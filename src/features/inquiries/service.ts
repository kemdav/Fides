import "server-only";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { isSitePublic } from "@/lib/storefront/visibility";
import type { createClient } from "@/lib/supabase/server";
import { insertInquiry, readInquiryTarget } from "./queries";
import type { InquiryInput } from "./schema";

export type InquiryOutcome = "sent" | "unavailable" | "suspended" | "offline";

type SessionClient = Awaited<ReturnType<typeof createClient>>;

/** the business is always found from its address. while its website is off, only its own team may try the form */
export async function sendInquiry(session: SessionClient, input: InquiryInput): Promise<InquiryOutcome> {
  const target = await readInquiryTarget(input.slug);
  if (!target) return "unavailable";
  if (target.status === "suspended") return "suspended";
  if (target.status !== "active") return "unavailable";
  if (!isSitePublic(target.status, target.isPublished) && !(await resolveTenantAccess(session, target.id))) return "offline";
  await insertInquiry(target.id, input);
  return "sent";
}
