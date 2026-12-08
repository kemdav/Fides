import "server-only";
import { z } from "zod";
import { publicEnv } from "@/lib/env";
import { logError } from "@/lib/log";
import { isMailConfigured, sendMail } from "@/lib/mail/mailer";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { isSitePublic } from "@/lib/storefront/visibility";
import type { createClient } from "@/lib/supabase/server";
import { buildInquiryAlertEmail } from "./inbox-model";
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
  const inserted = await insertInquiry(target.id, input);

  // best-effort alert to the business contact email; never fail a saved customer inquiry on mail errors
  if (target.alertEmail && z.email().safeParse(target.alertEmail).success && isMailConfigured()) {
    try {
      const alertEmail = buildInquiryAlertEmail({
        businessName: target.businessName,
        tenantSlug: target.slug,
        siteUrl: publicEnv.siteUrl,
        inquiryId: inserted.id,
        senderName: input.name,
        senderEmail: input.email,
        senderPhone: input.phone || null,
        topic: input.topic,
        message: input.message,
        receivedAt: inserted.createdAt,
        accentColor: target.accentColor,
      });
      await sendMail({
        to: { name: target.businessName, address: target.alertEmail },
        subject: alertEmail.subject,
        html: alertEmail.html,
        text: alertEmail.text,
        replyTo: alertEmail.replyTo,
      });
    } catch (error) {
      logError("inquiries.alert-email", error);
    }
  }

  return "sent";
}
