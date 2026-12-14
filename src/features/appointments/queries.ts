import "server-only";
import type { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database.types";
import { matchAny } from "@/lib/search";

// the signed-in user's client, so row level security applies
type Supabase = Awaited<ReturnType<typeof createClient>>;
export type AppointmentStatus = Database["public"]["Enums"]["appointment_status"];

export type AppointmentFilter = {
  tenantId: string;
  staffId: string | null;
  term: string;
  statuses: AppointmentStatus[] | null;
  from: string | null;
  before: string | null;
  branchId?: string | null;
};

type BaseFilterBuilder<Self> = {
  eq: (column: "branch_id", value: string) => Self;
  in: (column: "status", values: AppointmentStatus[]) => Self;
  gte: (column: "starts_at", value: string) => Self;
  lt: (column: "starts_at", value: string) => Self;
};

function applyBaseFilters<T extends BaseFilterBuilder<T>>(query: T, filter: AppointmentFilter): T {
  let next = query;
  if (filter.branchId) next = next.eq("branch_id", filter.branchId);
  if (filter.statuses) next = next.in("status", filter.statuses);
  if (filter.from) next = next.gte("starts_at", filter.from);
  if (filter.before) next = next.lt("starts_at", filter.before);
  return next;
}

function listQuery(supabase: Supabase, filter: AppointmentFilter, head: boolean) {
  let query = applyBaseFilters(
    supabase.from("appointment_list").select("*", { count: "exact", head }).eq("tenant_id", filter.tenantId),
    filter
  );
  // their own bookings, and ones where they perform one of the services
  if (filter.staffId) query = query.or(`staff_id.eq.${filter.staffId},assigned_staff_ids.cs.{${filter.staffId}}`);
  if (filter.term) query = query.or(matchAny(["customer_name", "noted_name", "service_names", "staff_name"], filter.term));
  return query;
}

export async function countAppointments(supabase: Supabase, filter: AppointmentFilter): Promise<number> {
  // when neither text search nor staff-service assignment filtering is active, count from the base table to avoid lateral view joins
  const { error, count } =
    !filter.term && !filter.staffId
      ? await applyBaseFilters(
          supabase.from("appointments").select("id", { count: "exact", head: true }).eq("tenant_id", filter.tenantId),
          filter
        )
      : await listQuery(supabase, filter, true);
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
