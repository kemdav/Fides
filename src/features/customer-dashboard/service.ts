import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { fail, ok } from "@/lib/result";
import type { ActionResult } from "@/lib/result";
import type { Database, Tables } from "@/types/database.types";
import { logError } from "@/lib/log";
import {
  countAppointments,
  findCustomerProfile,
  findReviewableVisits,
  findRecentVisits,
  findUpcomingAppointments,
} from "./queries";

export type CustomerDashboardMetrics = {
  nextAppointment: { startsAt: string; serviceNames: string[] } | null;
  completedVisits: number;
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

/** completed visits older than this are no longer asked about */
const REVIEW_PROMPT_DAYS = 30;

export type CustomerDashboardData = {
  customerName: string;
  metrics: CustomerDashboardMetrics;
  upcomingAppointments: CustomerDashboardAppointment[];
  recentVisits: CustomerDashboardAppointment[];
  /** the newest completed visit that has no review yet, or null */
  reviewPrompt: CustomerDashboardAppointment | null;
};

function relatedOne<T>(value: T | T[] | null): T | null {
  return Array.isArray(value) ? value[0] ?? null : value;
}

function relatedMany<T>(value: T | T[] | null): T[] {
  return Array.isArray(value) ? value : value ? [value] : [];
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
    serviceIds: row.appointment_services.flatMap(({ service_id }) => service_id ? [service_id] : []),
    serviceNames: row.appointment_services.flatMap(({ services, item_name }) => {
      const name = relatedOne(services)?.name ?? item_name;
      return name ? [name] : [];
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

    const reviewSince = new Date(Date.parse(now) - REVIEW_PROMPT_DAYS * 86_400_000).toISOString();
    const [upcomingRows, recentVisitRows, completedVisits, reviewableRows] = await Promise.all([
      findUpcomingAppointments(supabase, tenantId, customer.id, now),
      findRecentVisits(supabase, tenantId, customer.id),
      countAppointments(supabase, tenantId, customer.id, "completed"),
      findReviewableVisits(supabase, tenantId, customer.id, reviewSince),
    ]);
    const unreviewed = reviewableRows.find((row) => relatedMany(row.reviews).length === 0);
    const upcomingAppointments = upcomingRows.map(mapAppointment);
    const recentVisits = recentVisitRows.map(mapAppointment);
    const firstUpcoming = upcomingAppointments[0];
    return ok({
      customerName: customer.full_name.trim(),
      metrics: {
        nextAppointment: firstUpcoming
          ? { startsAt: firstUpcoming.startsAt, serviceNames: firstUpcoming.serviceNames }
          : null,
        completedVisits,
      },
      upcomingAppointments,
      recentVisits,
      reviewPrompt: unreviewed ? mapAppointment(unreviewed) : null,
    });
  } catch (error) {
    logError("customer-dashboard.load", error);
    return fail("INTERNAL", "Your customer dashboard is temporarily unavailable. Refresh to try again.");
  }
}
