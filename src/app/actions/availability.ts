"use server";

import { revalidatePath } from "next/cache";
import { availabilityParamsSchema, managementMutationSchema, mutateManagement } from "@/features/availability";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { fail } from "@/lib/result";
import type { ActionResult } from "@/lib/result";
import { getTenantBySlug } from "@/lib/supabase/queries";
import { createClient } from "@/lib/supabase/server";

export async function updateAvailabilityAction(slug: unknown, raw: unknown): Promise<ActionResult<void>> {
  const params = availabilityParamsSchema.safeParse({ slug });
  const parsed = managementMutationSchema.safeParse(raw);
  if (!params.success || !parsed.success) return fail("VALIDATION", "Check the availability details and try again.");

  const supabase = await createClient();
  const tenant = await getTenantBySlug(params.data.slug);
  if (!tenant) return fail("NOT_FOUND", "Workspace not found.");
  const access = await resolveTenantAccess(supabase, tenant.id);
  if (!access) return fail("FORBIDDEN", "You do not have access to this workspace.");

  const result = await mutateManagement(supabase, access, parsed.data);
  if (result.ok) {
    revalidatePath(`/${params.data.slug}/dashboard/availability`);
    if ("staffId" in parsed.data) {
      revalidatePath(`/${params.data.slug}/dashboard/staff`);
      revalidatePath(`/${params.data.slug}/dashboard/staff/${parsed.data.staffId}`);
    }
    revalidatePath(`/${params.data.slug}/book`);
  }
  return result;
}
