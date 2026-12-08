import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { matchAny } from "@/lib/search";

// the signed-in user's client, so row level security applies
type Supabase = Awaited<ReturnType<typeof createClient>>;

export type AppointmentFilter = {
  tenantId: string;
  staffId: string | null;
  term: string;
  statuses: string[] | null;
  from: string | null;
  before: string | null;
  branchId?: string | null;
};

function listQuery(supabase: Supabase, filter: AppointmentFilter, head: boolean) {
  let query = supabase.from("appointment_list").select("*", { count: "exact", head }).eq("tenant_id", filter.tenantId);
  // their own bookings, and ones where they perform one of the services
  if (filter.staffId) query = query.or(`staff_id.eq.${filter.staffId},assigned_staff_ids.cs.{${filter.staffId}}`);
  if (filter.branchId) query = query.eq("branch_id", filter.branchId);
  if (filter.statuses) query = query.in("status", filter.statuses);
  if (filter.from) query = query.gte("starts_at", filter.from);
  if (filter.before) query = query.lt("starts_at", filter.before);
  if (filter.term) query = query.or(matchAny(["customer_name", "noted_name", "service_names", "staff_name"], filter.term));
  return query;
}

export async function countAppointments(supabase: Supabase, filter: AppointmentFilter): Promise<number> {
  const { error, count } = await listQuery(supabase, filter, true);
  if (error) throw new Error(`could not count appointments: ${error.message}`);
  return count ?? 0;
}

export async function readAppointments(supabase: Supabase, filter: AppointmentFilter, newestFirst: boolean, first: number, last: number) {
  const { data, error } = await listQuery(supabase, filter, false)
    .order("starts_at", { ascending: !newestFirst })
    .order("id")
    .range(first, last);
  if (error) throw new Error(`could not load appointments: ${error.message}`);
  return data ?? [];
}

export async function readStaffName(supabase: Supabase, tenantId: string, staffId: string): Promise<string | null> {
  const { data, error } = await supabase.from("staff_members").select("full_name").eq("tenant_id", tenantId).eq("id", staffId).maybeSingle();
  if (error) throw new Error(`could not load the staff member: ${error.message}`);
  return data?.full_name ?? null;
}
