import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { fail, ok } from "@/lib/result";
import type { ActionResult } from "@/lib/result";
import type { Database, Tables } from "@/types/database.types";
import { logError } from "@/lib/log";
import {
  mapCustomerNotification,
  type CustomerDashboardNotification,
} from "./notifications-model";
import {
  countAppointments,
  countUnreadUpdates,
  findCustomerDashboardTenantId,
  findCustomerNotifications,
  findCustomerProfile,
  findRecentVisits,
  findUpcomingAppointments,
  markCustomerNotificationsRead,
} from "./queries";

export type CustomerDashboardMetrics = {
  nextAppointment: { startsAt: string; serviceNames: string[] } | null;
  completedVisits: number;
  unreadUpdates: number;
};

export type CustomerDashboardAppointment = {
  id: string;
  branchId: string | null;
  staffId: string | null;
  startsAt: string;
  status: Tables<"appointments">["status"];
  serviceIds: string[];
  serviceNames: string[];
  specialist: string;
  durationMinutes: number;
  totalCents: number;
};

export type CustomerDashboardData = {
  customerName: string;
  metrics: CustomerDashboardMetrics;
  notifications: CustomerDashboardNotification[];
  upcomingAppointments: CustomerDashboardAppointment[];
  recentVisits: CustomerDashboardAppointment[];
};

function relatedOne<T>(value: T | T[] | null): T | null {
  return Array.isArray(value) ? value[0] ?? null : value;
}

function mapAppointment(
  row: Awaited<ReturnType<typeof findUpcomingAppointments>>[number],
): CustomerDashboardAppointment {
  const staff = relatedOne(row.staff_members);
  return {
    id: row.id,
    branchId: row.branch_id,
    staffId: row.staff_id,
    startsAt: row.starts_at,
    status: row.status,
    serviceIds: row.appointment_services.map(({ service_id }) => service_id),
    serviceNames: row.appointment_services.flatMap(({ services }) => {
      const service = relatedOne(services);
      return service ? [service.name] : [];
    }),
    specialist: staff?.full_name?.trim() || "Staff assignment pending",
    durationMinutes: row.appointment_services.reduce((total, service) => total + service.duration_minutes, 0),
    totalCents: row.total_cents,
  };
}

export async function getCustomerDashboardData(
  supabase: SupabaseClient<Database>, tenantId: string, userId: string,
  now: string = new Date().toISOString(),
): Promise<ActionResult<CustomerDashboardData>> {
  try {
    const customer = await findCustomerProfile(supabase, tenantId, userId);
    if (!customer) return fail("FORBIDDEN", "This account has no customer profile with this business.");

    const [upcomingRows, recentVisitRows, completedVisits, unreadUpdates, notificationRows] = await Promise.all([
      findUpcomingAppointments(supabase, tenantId, customer.id, now),
      findRecentVisits(supabase, tenantId, customer.id),
      countAppointments(supabase, tenantId, customer.id, "completed"),
      countUnreadUpdates(supabase, tenantId, userId),
      findCustomerNotifications(supabase, tenantId, userId),
    ]);
    const upcomingAppointments = upcomingRows.map(mapAppointment);
    const recentVisits = recentVisitRows.map(mapAppointment);
    const notifications = notificationRows.map(mapCustomerNotification);
    const firstUpcoming = upcomingAppointments[0];
    return ok({
      customerName: customer.full_name.trim(),
      metrics: {
        nextAppointment: firstUpcoming
          ? { startsAt: firstUpcoming.startsAt, serviceNames: firstUpcoming.serviceNames }
          : null,
        completedVisits,
        unreadUpdates,
      },
      notifications,
      upcomingAppointments,
      recentVisits,
    });
  } catch (error) {
    logError("customer-dashboard.load", error);
    return fail("INTERNAL", "Your customer dashboard is temporarily unavailable. Refresh to try again.");
  }
}

export async function markCustomerDashboardNotificationsRead(
  supabase: SupabaseClient<Database>,
  slug: string,
  userId: string,
  notificationIds?: readonly string[],
): Promise<ActionResult<{ updatedCount: number; unreadUpdates: number }>> {
  try {
    const tenantId = await findCustomerDashboardTenantId(supabase, slug);
    if (!tenantId) return fail("NOT_FOUND", "This customer workspace is unavailable.");
    const customer = await findCustomerProfile(supabase, tenantId, userId);
    if (!customer) return fail("FORBIDDEN", "This account has no customer profile with this business.");

    const updatedCount = await markCustomerNotificationsRead(supabase, tenantId, userId, notificationIds);
    const unreadUpdates = await countUnreadUpdates(supabase, tenantId, userId);
    return ok({ updatedCount, unreadUpdates });
  } catch (error) {
    logError("customer-dashboard.notifications-read", error);
    return fail("INTERNAL", "Unable to update your notifications.");
  }
}
