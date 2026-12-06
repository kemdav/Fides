import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { fail, ok } from "@/lib/result";
import type { ActionResult } from "@/lib/result";
import type { Database } from "@/types/database.types";
import { countAppointments, countUnreadUpdates, findCustomerId, findNextAppointment } from "./queries";

export type CustomerDashboardMetrics = {
  nextAppointment: { startsAt: string; serviceNames: string[] } | null;
  completedVisits: number;
  unreadUpdates: number;
};

export async function getCustomerDashboardMetrics(
  supabase: SupabaseClient<Database>, tenantId: string, userId: string,
): Promise<ActionResult<CustomerDashboardMetrics>> {
  try {
    const customerId = await findCustomerId(supabase, tenantId, userId);
    if (!customerId) return fail("FORBIDDEN", "This account has no customer profile with this business.");

    const [nextAppointment, completedVisits, unreadUpdates] = await Promise.all([
      findNextAppointment(supabase, tenantId, customerId, new Date().toISOString(), ["pending_approval", "confirmed"]),
      countAppointments(supabase, tenantId, customerId, "completed"),
      countUnreadUpdates(supabase, tenantId, userId),
    ]);
    return ok({ nextAppointment, completedVisits, unreadUpdates });
  } catch {
    return fail("INTERNAL", "Your visit summary is temporarily unavailable. Refresh to try again.");
  }
}
