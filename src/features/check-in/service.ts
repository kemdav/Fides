import "server-only";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { canManageBookings } from "@/lib/merchant/workspace-roles";
import type { createClient } from "@/lib/supabase/server";
import { loadCheckInMembership, loadCheckInStatus, markAppointmentCheckedIn } from "./queries";
import type { CheckInSyncEntry, CheckInSyncResult } from "./schema";

type Client = Awaited<ReturnType<typeof createClient>>;

export async function syncCheckIns(client: Client, entries: CheckInSyncEntry[]): Promise<CheckInSyncResult[]> {
  const permissions = new Map<string, boolean>();
  const results: CheckInSyncResult[] = [];
  for (const entry of entries) {
    let allowed = permissions.get(entry.tenantId);
    if (allowed === undefined) {
      const access = await resolveTenantAccess(client, entry.tenantId);
      const membership = access && await loadCheckInMembership(client, access.tenantId, access.userId);
      allowed = Boolean(membership && !membership.error && canManageBookings(membership.data?.role));
      permissions.set(entry.tenantId, allowed);
    }
    if (!allowed) {
      results.push({ ...entry, success: false, retry: true, error: "Sign in with access to this workspace to sync its check-ins." });
      continue;
    }

    const updated = await markAppointmentCheckedIn(client, entry.tenantId, entry.appointmentId);
    if (!updated.error && updated.data) {
      results.push({ ...entry, success: true });
      continue;
    }

    // either replay path may already have updated the same appointment
    const current = await loadCheckInStatus(client, entry.tenantId, entry.appointmentId);
    if (current.data?.status === "checked_in") {
      results.push({ ...entry, success: true });
    } else if (updated.error || current.error || current.data?.status === "confirmed") {
      results.push({ ...entry, success: false, retry: true, error: "This check-in could not sync yet." });
    } else {
      results.push({
        ...entry, success: false, retry: false,
        error: current.data
          ? "The appointment is no longer confirmed. Review its status in Appointments."
          : "The code did not match an appointment in this workspace. Verify the code and try again.",
      });
    }
  }
  return results;
}
