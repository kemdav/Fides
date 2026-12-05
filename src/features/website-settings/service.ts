import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { TenantAccess } from "@/lib/merchant/access";
import { fail, ok } from "@/lib/result";
import type { ActionResult } from "@/lib/result";
import type { Database } from "@/types/database.types";
import { getActiveWebsiteSlug, writeWebsiteVisibility } from "./queries";

export async function setWebsiteVisibility(
  client: SupabaseClient<Database>,
  access: TenantAccess | null,
  isPublished: boolean,
): Promise<ActionResult<{ slug: string }>> {
  if (access?.role !== "owner") {
    return fail("FORBIDDEN", "Only the business owner can change website visibility.");
  }

  const slug = await getActiveWebsiteSlug(client, access.tenantId);
  if (!slug) return fail("INVALID_STATE", "Website visibility requires an active business.");

  const updated = await writeWebsiteVisibility(client, access.tenantId, isPublished);
  if (!updated) return fail("INTERNAL", "Website visibility could not be updated. Try again.");

  return ok({ slug });
}
