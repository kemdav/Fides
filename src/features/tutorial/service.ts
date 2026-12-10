import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { fail, ok } from "@/lib/result";
import type { ActionResult } from "@/lib/result";
import { getTenantBySlug } from "@/lib/supabase/queries";
import type { Database } from "@/types/database.types";
import { resolveTenantAccess } from "@/lib/merchant/access";
import type { MerchantTourKey, TourKey, TourProgress } from "./model";
import { findMerchantProgress, findProgress, isCustomerOf, upsertMerchantProgress, upsertProgress } from "./queries";
import type { SaveMerchantTourProgressInput, SaveTourProgressInput } from "./schema";

type Client = SupabaseClient<Database>;

/** a signed-in customer's saved place in each tutorial (null when not started). a visitor without a customer account keeps the tours in the browser only */
export type TourState = { syncs: true; saved: Record<TourKey, TourProgress | null> } | { syncs: false };

export async function loadTourState(supabase: Client, tenantId: string): Promise<TourState> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || !(await isCustomerOf(supabase, tenantId, user.id))) return { syncs: false };
  const found = await findProgress(supabase, tenantId, user.id);
  return { syncs: true, saved: { booking: found.booking ?? null, storefront: found.storefront ?? null } };
}

/** saves where the customer is. the business comes from the address, never from the browser */
export async function saveTourProgress(supabase: Client, input: SaveTourProgressInput): Promise<ActionResult> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail("UNAUTHENTICATED", "Sign in to save your progress.");
  const tenant = await getTenantBySlug(input.slug);
  if (!tenant || (tenant.status !== "active" && tenant.status !== "suspended")) return fail("NOT_FOUND", "Business not found.");
  if (!(await isCustomerOf(supabase, tenant.id, user.id))) return fail("FORBIDDEN", "Progress is saved for customers only.");
  await upsertProgress(supabase, tenant.id, user.id, input.tour, { status: input.status, step: input.step });
  return ok(undefined);
}

/** a business member's saved place in each merchant tutorial at this business (null when not started) */
export async function loadMerchantTourProgress(supabase: Client, tenantId: string): Promise<Record<MerchantTourKey, TourProgress | null>> {
  const access = await resolveTenantAccess(supabase, tenantId, { allowSuspended: true });
  if (!access) return { branding: null };
  const found = await findMerchantProgress(supabase, access.tenantId, access.userId);
  return { branding: found.branding ?? null };
}

/** saves where the member is. the business must be one they work at, whatever the browser sent */
export async function saveMerchantTourProgress(supabase: Client, input: SaveMerchantTourProgressInput): Promise<ActionResult> {
  const access = await resolveTenantAccess(supabase, input.tenantId, { allowSuspended: true });
  if (!access) return fail("FORBIDDEN", "Progress is saved for members of this business only.");
  await upsertMerchantProgress(supabase, access.tenantId, access.userId, input.tour, { status: input.status, step: input.step });
  return ok(undefined);
}
