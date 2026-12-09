import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Tables } from "@/types/database.types";

type SessionClient = SupabaseClient<Database>;

export type CustomerDashboardAppointmentRow = Pick<
  Tables<"appointments">,
  "id" | "branch_id" | "staff_id" | "starts_at" | "status" | "total_cents"
> & {
  staff_members: { full_name: string } | { full_name: string }[] | null;
  appointment_services: {
    duration_minutes: number;
    /** empty for a package line */
    service_id: string | null;
    item_name: string | null;
    services: { name: string } | { name: string }[] | null;
  }[];
};

export type ReviewPromptRow = CustomerDashboardAppointmentRow & { reviews: { id: string }[] | { id: string } | null };

/** the newest completed visits since `since`, with whether each already has a review (own reviews are readable by the customer) */
export async function findReviewableVisits(
  supabase: SessionClient, tenantId: string, customerId: string, since: string,
): Promise<ReviewPromptRow[]> {
  const { data, error } = await supabase.from("appointments")
    .select("id, branch_id, staff_id, starts_at, status, total_cents, staff_members(full_name), appointment_services(service_id, item_name, duration_minutes, services(name)), reviews(id)")
    .eq("tenant_id", tenantId).eq("customer_id", customerId).eq("status", "completed").gte("starts_at", since)
    .order("starts_at", { ascending: false }).order("id", { ascending: false }).limit(10);
  if (error) throw error;
  return data ?? [];
}

export async function findCustomerProfile(
  supabase: SessionClient, tenantId: string, userId: string,
): Promise<Pick<Tables<"customers">, "id" | "full_name"> | null> {
  const { data, error } = await supabase.from("customers").select("id, full_name")
    .eq("tenant_id", tenantId).eq("profile_id", userId).maybeSingle();
  if (error) throw error;
  return data;
}

export async function findUpcomingAppointments(
  supabase: SessionClient, tenantId: string, customerId: string, startsFrom: string,
): Promise<CustomerDashboardAppointmentRow[]> {
  const { data, error } = await supabase.from("appointments")
    .select("id, branch_id, staff_id, starts_at, status, total_cents, staff_members(full_name), appointment_services(service_id, item_name, duration_minutes, services(name))")
    .eq("tenant_id", tenantId).eq("customer_id", customerId)
    .in("status", ["pending_approval", "confirmed"]).gte("starts_at", startsFrom)
    .order("starts_at").order("id").limit(5);
  if (error) throw error;
  return data ?? [];
}

export async function findRecentVisits(
  supabase: SessionClient, tenantId: string, customerId: string,
): Promise<CustomerDashboardAppointmentRow[]> {
  const { data, error } = await supabase.from("appointments")
    .select("id, branch_id, staff_id, starts_at, status, total_cents, staff_members(full_name), appointment_services(service_id, item_name, duration_minutes, services(name))")
    .eq("tenant_id", tenantId).eq("customer_id", customerId).eq("status", "completed")
    .order("starts_at", { ascending: false }).order("id", { ascending: false }).limit(5);
  if (error) throw error;
  return data ?? [];
}

export async function countAppointments(
  supabase: SessionClient, tenantId: string, customerId: string, status: Tables<"appointments">["status"],
): Promise<number> {
  const { count, error } = await supabase.from("appointments")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId).eq("customer_id", customerId).eq("status", status);
  if (error) throw error;
  return count ?? 0;
}
