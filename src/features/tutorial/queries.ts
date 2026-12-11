import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import { MERCHANT_TOUR_KEYS, TOUR_KEYS, TOUR_STATUSES } from "./model";
import type { MerchantTourKey, TourKey, TourProgress } from "./model";

type Client = SupabaseClient<Database>;

// both reads and the write run as the signed-in customer, so the table's policies decide what they can touch

/** true when the account holds a customer record at the business */
export async function isCustomerOf(supabase: Client, tenantId: string, userId: string): Promise<boolean> {
  const { count, error } = await supabase.from("customers").select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId).eq("profile_id", userId);
  if (error) throw error;
  return (count ?? 0) > 0;
}

/** where the customer is in each tutorial they have started at this business */
export async function findProgress(supabase: Client, tenantId: string, userId: string): Promise<Partial<Record<TourKey, TourProgress>>> {
  const { data, error } = await supabase.from("customer_tutorial_progress").select("tour_key, status, step")
    .eq("tenant_id", tenantId).eq("profile_id", userId);
  if (error) throw error;
  const found: Partial<Record<TourKey, TourProgress>> = {};
  for (const row of data ?? []) {
    const tour = TOUR_KEYS.find((key) => key === row.tour_key);
    const status = TOUR_STATUSES.find((value) => value === row.status);
    if (tour && status) found[tour] = { status, step: row.step };
  }
  return found;
}

export async function upsertProgress(supabase: Client, tenantId: string, userId: string, tour: TourKey, progress: TourProgress): Promise<void> {
  const finished = progress.status !== "in_progress";
  const { error } = await supabase.from("customer_tutorial_progress").upsert({
    profile_id: userId, tenant_id: tenantId, tour_key: tour,
    status: progress.status, step: progress.step,
    started_at: finished ? undefined : new Date().toISOString(),
    finished_at: finished ? new Date().toISOString() : null,
  }, { onConflict: "profile_id,tenant_id,tour_key" });
  if (error) throw error;
}

/** where a business member is in each merchant tutorial at this business */
export async function findMerchantProgress(supabase: Client, tenantId: string, userId: string): Promise<Partial<Record<MerchantTourKey, TourProgress>>> {
  const { data, error } = await supabase.from("merchant_tutorial_progress").select("tour_key, status, step")
    .eq("tenant_id", tenantId).eq("profile_id", userId);
  if (error) throw error;
  const found: Partial<Record<MerchantTourKey, TourProgress>> = {};
  for (const row of data ?? []) {
    const tour = MERCHANT_TOUR_KEYS.find((key) => key === row.tour_key);
    const status = TOUR_STATUSES.find((value) => value === row.status);
    if (tour && status) found[tour] = { status, step: row.step };
  }
  return found;
}

export async function upsertMerchantProgress(supabase: Client, tenantId: string, userId: string, tour: MerchantTourKey, progress: TourProgress): Promise<void> {
  const finished = progress.status !== "in_progress";
  const { error } = await supabase.from("merchant_tutorial_progress").upsert({
    profile_id: userId, tenant_id: tenantId, tour_key: tour,
    status: progress.status, step: progress.step,
    started_at: finished ? undefined : new Date().toISOString(),
    finished_at: finished ? new Date().toISOString() : null,
  }, { onConflict: "profile_id,tenant_id,tour_key" });
  if (error) throw error;
}
