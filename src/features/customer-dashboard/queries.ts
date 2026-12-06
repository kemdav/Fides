import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Tables } from "@/types/database.types";

type SessionClient = SupabaseClient<Database>;

export async function findCustomerId(
  supabase: SessionClient, tenantId: string, userId: string,
): Promise<string | null> {
  const { data, error } = await supabase.from("customers").select("id")
    .eq("tenant_id", tenantId).eq("profile_id", userId).maybeSingle();
  if (error) throw error;
  return data?.id ?? null;
}

export async function findNextAppointment(
  supabase: SessionClient, tenantId: string, customerId: string,
  startsFrom: string, statuses: readonly Tables<"appointments">["status"][],
): Promise<{ startsAt: string; serviceNames: string[] } | null> {
  const { data, error } = await supabase.from("appointments")
    .select("starts_at, appointment_services(services(name))")
    .eq("tenant_id", tenantId).eq("customer_id", customerId)
    .in("status", statuses).gte("starts_at", startsFrom)
    .order("starts_at").order("id").limit(1).maybeSingle();
  if (error) throw error;
  if (!data) return null;

  return {
    startsAt: data.starts_at,
    serviceNames: data.appointment_services.flatMap(({ services }) => services ? [services.name] : []),
  };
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

export async function countUnreadUpdates(
  supabase: SessionClient, tenantId: string, userId: string,
): Promise<number> {
  const { count, error } = await supabase.from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId).eq("recipient_id", userId)
    .eq("channel", "in_app").is("read_at", null);
  if (error) throw error;
  return count ?? 0;
}
