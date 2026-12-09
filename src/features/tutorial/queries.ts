import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import { TOUR_STATUSES } from "./model";
import type { TourKey, TourProgress } from "./model";

type Client = SupabaseClient<Database>;

// both reads and the write run as the signed-in customer, so the table's policies decide what they can touch

/** true when the account holds a customer record at the business */
export async function isCustomerOf(supabase: Client, tenantId: string, userId: string): Promise<boolean> {
  const { count, error } = await supabase.from("customers").select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId).eq("profile_id", userId);
  if (error) throw error;
  return (count ?? 0) > 0;
}

export async function findProgress(supabase: Client, tenantId: string, userId: string, tour: TourKey): Promise<TourProgress | null> {
  const { data, error } = await supabase.from("customer_tutorial_progress").select("status, step")
    .eq("tenant_id", tenantId).eq("profile_id", userId).eq("tour_key", tour).maybeSingle();
  if (error) throw error;
  const status = TOUR_STATUSES.find((value) => value === data?.status);
  return data && status ? { status, step: data.step } : null;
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
