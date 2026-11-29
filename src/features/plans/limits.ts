import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { logError } from "@/lib/log";
import { createAdminClient } from "@/lib/supabase/admin";

// what a business's plan allows. callers must have established which business they may ask about

export type PlanFeature = "custom_domain_qr" | "reports_commissions";

// the generated types lack these functions
const server = (): SupabaseClient => createAdminClient();

async function call<T>(fn: string, args: Record<string, string>, result: z.ZodType<T>): Promise<T> {
  const { data, error } = await server().rpc(fn, args);
  if (error) throw new Error(`could not check the plan (${fn}): ${error.message}`);
  return result.parse(data);
}

export function hasPlanFeature(tenantId: string, feature: PlanFeature): Promise<boolean> {
  return call("tenant_has_feature", { p_tenant_id: tenantId, p_feature: feature }, z.boolean());
}

export function countAppointmentsThisMonth(tenantId: string): Promise<number> {
  return call("tenant_appointments_in_month", { p_tenant_id: tenantId }, z.number());
}

export type AppointmentAllowance = { used: number; limit: number | null };

export async function appointmentAllowance(tenantId: string): Promise<AppointmentAllowance> {
  const [used, limit] = await Promise.all([
    countAppointmentsThisMonth(tenantId),
    call("tenant_plan_limit", { p_tenant_id: tenantId, p_feature: "appointments_per_month" }, z.number().nullable()),
  ]);
  return { used, limit };
}

/** for the public booking page. a failed check must not take the page down: the database still enforces it */
export async function canBookOnline(tenantId: string): Promise<boolean> {
  try {
    return await call("tenant_can_book_online", { p_tenant_id: tenantId }, z.boolean());
  } catch (error) {
    logError("plans.online-booking", error);
    return true;
  }
}
