"use server";

import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { availabilityParamsSchema, managementMutationSchema, mutateManagement } from "@/features/availability";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { fail } from "@/lib/result";
import { safely } from "@/lib/safe-action";
import type { ActionResult } from "@/lib/result";
import { getTenantBySlug } from "@/lib/supabase/queries";
import { createClient } from "@/lib/supabase/server";

export async function updateAvailabilityAction(slug: unknown, raw: unknown): Promise<ActionResult<void>> {
  const params = availabilityParamsSchema.safeParse({ slug });
  const parsed = managementMutationSchema.safeParse(raw);
  if (!params.success || !parsed.success) return fail("VALIDATION", "Check the availability details and try again.");

  return safely<ActionResult<void>>("availability.update", fail("INTERNAL", "The change could not be saved. Please try again."), () => update(params.data.slug, parsed.data));
}

async function update(slug: string, change: z.output<typeof managementMutationSchema>): Promise<ActionResult<void>> {
  const supabase = await createClient();
  const tenant = await getTenantBySlug(slug);
  if (!tenant) return fail("NOT_FOUND", "Workspace not found.");
  const access = await resolveTenantAccess(supabase, tenant.id);
  if (!access) return fail("FORBIDDEN", "You do not have access to this workspace.");

  const result = await mutateManagement(supabase, access, change);
  if (result.ok) {
    revalidatePath(`/${slug}/dashboard/availability`);
    if ("staffId" in change) {
      revalidatePath(`/${slug}/dashboard/staff`);
      revalidatePath(`/${slug}/dashboard/staff/${change.staffId}`);
    }
    revalidatePath(`/${slug}/book`);
  }
  return result;
}
