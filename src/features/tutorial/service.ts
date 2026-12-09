import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { fail, ok } from "@/lib/result";
import type { ActionResult } from "@/lib/result";
import { getTenantBySlug } from "@/lib/supabase/queries";
import type { Database } from "@/types/database.types";
import type { TourKey, TourProgress } from "./model";
import { findProgress, isCustomerOf, upsertProgress } from "./queries";
import type { SaveTourProgressInput } from "./schema";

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
