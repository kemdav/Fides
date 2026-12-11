import "server-only";
import { createClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env";
import { logError } from "@/lib/log";
import type { Database } from "@/types/database.types";
import { FALLBACK_TIERS, toPublicPlan, withLimits, type PublicPlan, type TierLimits } from "./catalog";

type FeatureRow = { feature_key: string; enabled: boolean; limit_value: number | null };

/** null for a limit means unlimited. a plan without any limit rows shows none */
function limitsOf(rows: FeatureRow[]): TierLimits | undefined {
  const valueOf = (key: string) => rows.find((row) => row.feature_key === key);
  const staff = valueOf("staff_accounts");
  const appointments = valueOf("appointments_per_month");
  const branches = valueOf("branches");
  if (!staff && !appointments && !branches) return undefined;
  return {
    staff: staff?.limit_value ?? null,
    appointments: appointments?.limit_value ?? null,
    branches: branches?.limit_value ?? null,
    customDomain: valueOf("custom_domain_qr")?.enabled ?? false,
    commissions: valueOf("reports_commissions")?.enabled ?? false,
    inventory: valueOf("inventory")?.enabled ?? false,
  };
}

/**
 * The active plans for the public pages. Reads with the public key and no cookies
 * (the catalog is public), so those pages can stay prerendered and revalidated.
 */
export async function getPublicPlans(): Promise<PublicPlan[]> {
  if (publicEnv.supabaseUrl && publicEnv.supabaseKey) {
    try {
      const supabase = createClient<Database>(publicEnv.supabaseUrl, publicEnv.supabaseKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const [tiers, limits] = await Promise.all([
        supabase
          .from("subscription_tiers")
          .select("id, code, name, price_cents, description, features")
          .eq("active", true)
          .order("sort_order")
          .order("price_cents"),
        supabase.from("tier_features").select("tier_id, feature_key, enabled, limit_value"),
      ]);
      if (tiers.error) throw new Error(tiers.error.message);
      if (limits.error) throw new Error(limits.error.message);
      if (tiers.data.length) {
        return tiers.data.map(({ id, ...row }) => toPublicPlan(withLimits(row, limitsOf(limits.data.filter((feature) => feature.tier_id === id)))));
      }
    } catch (error) {
      logError("plans.public", error);
    }
  }
  return FALLBACK_TIERS.map(toPublicPlan);
}
