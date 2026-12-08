import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Tables } from "@/types/database.types";

import { customerNotificationTypes } from "./notifications-model";
import type { CustomerNotificationRow } from "./notifications-model";

type SessionClient = SupabaseClient<Database>;

export type CustomerDashboardAppointmentRow = Pick<
  Tables<"appointments">,
  "id" | "branch_id" | "staff_id" | "starts_at" | "status" | "total_cents"
> & {
  staff_members: { full_name: string } | { full_name: string }[] | null;
  appointment_services: {
    duration_minutes: number;
    service_id: string;
    services: { name: string } | { name: string }[] | null;
  }[];
};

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
    .select("id, branch_id, staff_id, starts_at, status, total_cents, staff_members(full_name), appointment_services(service_id, duration_minutes, services(name))")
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
    .select("id, branch_id, staff_id, starts_at, status, total_cents, staff_members(full_name), appointment_services(service_id, duration_minutes, services(name))")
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

export async function findCustomerNotifications(
  supabase: SessionClient, tenantId: string, userId: string,
): Promise<CustomerNotificationRow[]> {
  const { data, error } = await supabase.from("notifications")
    .select("id, type, payload, read_at, created_at")
    .eq("tenant_id", tenantId).eq("recipient_id", userId).eq("channel", "in_app").in("type", customerNotificationTypes)
    .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(50);
  if (error) throw error;
  return data ?? [];
}

export async function countUnreadUpdates(
  supabase: SessionClient, tenantId: string, userId: string,
): Promise<number> {
  const { count, error } = await supabase.from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId).eq("recipient_id", userId)
    .eq("channel", "in_app").in("type", customerNotificationTypes).is("read_at", null);
  if (error) throw error;
  return count ?? 0;
}

export async function markCustomerNotificationsRead(
  supabase: SessionClient,
  tenantId: string,
  userId: string,
  notificationIds?: readonly string[],
): Promise<void> {
  const update = supabase.from("notifications").update({ read_at: new Date().toISOString() })
    .eq("tenant_id", tenantId).eq("recipient_id", userId).eq("channel", "in_app").in("type", customerNotificationTypes)
    .is("read_at", null);
  const result = notificationIds
    ? await update.in("id", [...notificationIds])
    : await update;
  if (result.error) throw result.error;
}
