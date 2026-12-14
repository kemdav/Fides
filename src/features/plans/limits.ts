import "server-only";
import { z } from "zod";
import { logError } from "@/lib/log";
import { createAdminClient } from "@/lib/supabase/admin";

// what a business's plan allows. callers must have established which business they may ask about

export type PlanFeature = "custom_domain_qr" | "reports_commissions" | "inventory";

function parseLimitResult<T>(fn: string, res: { data: unknown; error: { message: string } | null }, schema: z.ZodType<T>): T {
  if (res.error) throw new Error(`could not check the plan (${fn}): ${res.error.message}`);
  return schema.parse(res.data);
}

export async function hasPlanFeature(tenantId: string, feature: PlanFeature): Promise<boolean> {
  const res = await createAdminClient().rpc("tenant_has_feature", { p_tenant_id: tenantId, p_feature: feature });
  return parseLimitResult("tenant_has_feature", res, z.boolean());
}

export async function countAppointmentsThisMonth(tenantId: string): Promise<number> {
  const res = await createAdminClient().rpc("tenant_appointments_in_month", { p_tenant_id: tenantId });
  return parseLimitResult("tenant_appointments_in_month", res, z.number());
}

export type AppointmentAllowance = { used: number; limit: number | null };

export async function appointmentAllowance(tenantId: string): Promise<AppointmentAllowance> {
  try {
    const admin = createAdminClient();
    const [used, limitRes] = await Promise.all([
      countAppointmentsThisMonth(tenantId),
      admin.rpc("tenant_plan_limit", { p_tenant_id: tenantId, p_feature: "appointments_per_month" }),
    ]);
    return { used, limit: parseLimitResult("tenant_plan_limit", limitRes, z.number().nullable()) };
  } catch (error) {
    logError("plans.appointment-allowance", error);
    return { used: 0, limit: null };
  }
}

/** for the public booking page. a failed check must not take the page down: the database still enforces it */
export async function canBookOnline(tenantId: string): Promise<boolean> {
  try {
    const res = await createAdminClient().rpc("tenant_can_book_online", { p_tenant_id: tenantId });
    return parseLimitResult("tenant_can_book_online", res, z.boolean());
  } catch (error) {
    logError("plans.online-booking", error);
    return true;
  }
}
