import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { AdminClient } from "@/lib/supabase/admin";
import type { PlanInput } from "./schema";

// the generated types lack the newer functions, so those calls use an untyped client and parse the result
const untyped = (admin: AdminClient): SupabaseClient => admin;

const RUNNING = ["trialing", "active", "past_due"] as const;
const BATCH = 100;

export async function readTiers(admin: AdminClient) {
  const [tiers, features] = await Promise.all([
    admin.from("subscription_tiers").select("*").order("price_cents").order("sort_order"),
    admin.from("tier_features").select("tier_id, feature_key, enabled, limit_value"),
  ]);
  if (tiers.error) throw new Error(`could not load plans: ${tiers.error.message}`);
  if (features.error) throw new Error(`could not load plan features: ${features.error.message}`);
  return { tiers: tiers.data, features: features.data };
}

export async function countSubscribers(admin: AdminClient, tierId: string): Promise<number> {
  const { error, count } = await admin
    .from("subscriptions")
    .select("id", { count: "exact", head: true })
    .eq("tier_id", tierId)
    .in("status", [...RUNNING]);
  if (error) throw new Error(`could not count subscribers: ${error.message}`);
  return count ?? 0;
}

export async function callSavePlan(
  admin: AdminClient,
  input: PlanInput,
  newCode: string | null,
  actor: { id: string; displayName: string }
) {
  return untyped(admin).rpc("save_plan", {
    p_code: input.code ?? null,
    p_new_code: newCode,
    p_name: input.name,
    p_price_cents: Math.round(input.price * 100),
    p_eyebrow: input.eyebrow,
    p_description: input.description,
    p_features: input.features,
    p_staff_limit: input.staffLimit,
    p_branch_limit: input.branchLimit,
    p_appointment_limit: input.appointmentLimit,
    p_custom_domain: input.customDomain,
    p_commissions: input.commissions,
    p_actor_id: actor.id,
    p_actor_name: actor.displayName,
  });
}

export const savedPlan = z.object({ code: z.string(), old_price_cents: z.number().nullable() });

export async function callSetPlanActive(admin: AdminClient, code: string, active: boolean, actor: { id: string; displayName: string }) {
  return untyped(admin).rpc("set_plan_active", { p_code: code, p_active: active, p_actor_id: actor.id, p_actor_name: actor.displayName });
}

/** who pays for a plan now and will be billed again, with what the notice needs */
export async function readBilledSubscribers(admin: AdminClient, code: string) {
  const tier = await admin.from("subscription_tiers").select("id").eq("code", code).single();
  if (tier.error) throw new Error(`could not load the plan: ${tier.error.message}`);

  const subscriptions = [];
  // the api returns at most 1000 rows per request
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin
      .from("subscriptions")
      .select("tenant_id, status, trial_ends_at, current_period_end, cancel_at_period_end")
      .eq("tier_id", tier.data.id)
      .in("status", [...RUNNING])
      .order("tenant_id")
      .range(from, from + 999);
    if (error) throw new Error(`could not load subscribers: ${error.message}`);
    subscriptions.push(...data.filter((row) => !row.cancel_at_period_end));
    if (data.length < 1000) break;
  }

  const tenantIds = subscriptions.map((row) => row.tenant_id);
  const applications = [];
  for (let start = 0; start < tenantIds.length; start += BATCH) {
    const { data, error } = await admin
      .from("account_applications")
      .select("id, tenant_id, email, full_name")
      .in("tenant_id", tenantIds.slice(start, start + BATCH))
      .in("status", ["approved", "suspended"]);
    if (error) throw new Error(`could not load subscriber contacts: ${error.message}`);
    applications.push(...data);
  }

  const businesses = [];
  for (let start = 0; start < applications.length; start += BATCH) {
    const { data, error } = await admin
      .from("application_businesses")
      .select("application_id, business_name")
      .in(
        "application_id",
        applications.slice(start, start + BATCH).map((row) => row.id)
      );
    if (error) throw new Error(`could not load business names: ${error.message}`);
    businesses.push(...data);
  }

  return { subscriptions, applications, businesses };
}
