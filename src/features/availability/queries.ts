import "server-only";
import type { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/database.types";
import type { ManagementMutation } from "./schema";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type MutationResult = { id: string | null; code: string | null };
export type WeeklyShiftRow = TimeRange & { original_start?: string; original_end?: string; breaks: TimeRange[]; remove?: true };

export async function writeWeeklyStaffShifts(
  supabase: Supabase, tenantId: string, staffId: string, shifts: WeeklyShiftRow[],
): Promise<MutationResult> {
  const { data, error } = await supabase.rpc("save_weekly_staff_shifts", {
    p_tenant_id: tenantId, p_staff_id: staffId, p_shifts: shifts,
  });
  return { id: data, code: error ? error.code || "INTERNAL" : null };
}

export async function writeStaffShift(
  supabase: Supabase, tenantId: string, staffId: string, id: string | undefined, range: TimeRange, breaks: TimeRange[],
): Promise<MutationResult> {
  const { data, error } = await supabase.rpc("save_staff_shift", {
    p_tenant_id: tenantId, p_staff_id: staffId, p_shift_id: id,
    p_starts_at: range.starts_at, p_ends_at: range.ends_at, p_breaks: breaks,
  });
  return { id: data, code: error ? error.code || "INTERNAL" : null };
}

export async function writeStaffLeave(
  supabase: Supabase, tenantId: string, input: Extract<ManagementMutation, { operation: "addTimeOff" | "editTimeOff" }>,
): Promise<MutationResult> {
  const table = supabase.from("leaves");
  const values = { starts_on: input.startDate, ends_on: input.endDate, reason: input.reason || null };
  const write = input.operation === "editTimeOff"
    ? table.update(values).eq("tenant_id", tenantId).eq("id", input.id).eq("staff_id", input.staffId).eq("approved", true)
    : table.insert({ ...values, tenant_id: tenantId, staff_id: input.staffId, approved: true });
  const { data, error } = await write.select("id").maybeSingle();
  return { id: data?.id ?? null, code: error ? error.code || "INTERNAL" : null };
}
type ManagementRows = {
  resources: (Pick<Tables<"resources">, "id" | "name" | "type" | "capacity" | "active"> & {
    service_resources: Pick<Tables<"service_resources">, "service_id">[];
  })[];
  services: Pick<Tables<"services">, "id" | "name">[];
  closures: Pick<Tables<"business_closures">, "id" | "starts_at" | "ends_at" | "reason">[];
  resourceClosures: Pick<Tables<"resource_closures">, "id" | "resource_id" | "starts_at" | "ends_at" | "reason">[];
  leaves: (Pick<Tables<"leaves">, "id" | "staff_id" | "starts_on" | "ends_on" | "reason"> & {
    staff_members: Pick<Tables<"staff_members">, "full_name"> | null;
  })[];
};

const MANAGEMENT_BATCH_SIZE = 500;

async function readManagementRows<T>(
  read: (first: number, last: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[] | null> {
  const rows: T[] = [];
  for (let first = 0; ; first += MANAGEMENT_BATCH_SIZE) {
    const { data, error } = await read(first, first + MANAGEMENT_BATCH_SIZE - 1);
    if (error || !data) return null;
    rows.push(...data);
    if (data.length < MANAGEMENT_BATCH_SIZE) return rows;
  }
}

/** a null branch means the business has one, so nothing is filtered */
const inBranch = (branchId: string | null): { branch_id?: string } => (branchId ? { branch_id: branchId } : {});

export async function readManagement(supabase: Supabase, tenantId: string, branchId: string | null): Promise<ManagementRows | null> {
  const [resources, services, closures, resourceClosures, leaves] = await Promise.all([
    readManagementRows((first, last) => supabase.from("resources")
      .select("id, name, type, capacity, active, service_resources(service_id)")
      .eq("tenant_id", tenantId).match(inBranch(branchId)).order("active", { ascending: false }).order("name").order("id").range(first, last)),
    readManagementRows((first, last) => supabase.from("services").select("id, name")
      .eq("tenant_id", tenantId).order("name").order("id").range(first, last)),
    readManagementRows((first, last) => supabase.from("business_closures").select("id, starts_at, ends_at, reason")
      .eq("tenant_id", tenantId).order("starts_at").order("id").range(first, last)),
    readManagementRows((first, last) => supabase.from("resource_closures").select("id, resource_id, starts_at, ends_at, reason")
      .eq("tenant_id", tenantId).order("starts_at").order("id").range(first, last)),
    readManagementRows((first, last) => supabase.from("leaves").select("id, staff_id, starts_on, ends_on, reason, staff_members!leaves_staff_fkey!inner(full_name)")
      .eq("tenant_id", tenantId).match(branchId ? { "staff_members.branch_id": branchId } : {}).eq("approved", true).order("starts_on").order("id").range(first, last)),
  ]);
  if (!resources || !services || !closures || !resourceClosures || !leaves) return null;
  return { resources, services, closures, resourceClosures, leaves };
}

export async function writeResource(
  supabase: Supabase,
  tenantId: string,
  input: Extract<ManagementMutation, { operation: "saveResource" | "archiveResource" }>,
  branchId: string | null,
): Promise<MutationResult> {
  if (input.operation === "saveResource") {
    const { data, error } = await supabase.rpc("save_shared_resource", {
      p_tenant_id: tenantId,
      p_name: input.name,
      p_type: input.type,
      p_capacity: input.capacity,
      p_service_ids: input.serviceIds,
      p_resource_id: input.id,
      ...(branchId && { p_branch_id: branchId }),
    });
    return { id: data, code: error?.code ?? null };
  }
  const { data, error } = await supabase.from("resources").update({ active: false })
    .eq("tenant_id", tenantId).eq("id", input.id).select("id").maybeSingle();
  return { id: data?.id ?? null, code: error?.code ?? null };
}

export async function writeResourceClosure(
  supabase: Supabase,
  tenantId: string,
  id: string | undefined,
  row?: Pick<Tables<"resource_closures">, "resource_id" | "starts_at" | "ends_at" | "reason">,
): Promise<MutationResult> {
  const table = supabase.from("resource_closures");
  const operation = row
    ? id
      ? table.update({ starts_at: row.starts_at, ends_at: row.ends_at, reason: row.reason }).eq("tenant_id", tenantId).eq("id", id)
      : table.insert({ ...row, tenant_id: tenantId })
    : table.delete().eq("tenant_id", tenantId).eq("id", id ?? "");
  const { data, error } = await operation.select("id").maybeSingle();
  return { id: data?.id ?? null, code: error?.code ?? null };
}

export async function writeClosure(
  supabase: Supabase,
  tenantId: string,
  id: string | undefined,
  row?: Pick<Tables<"business_closures">, "starts_at" | "ends_at" | "reason">,
): Promise<MutationResult> {
  const table = supabase.from("business_closures");
  const operation = row
    ? id ? table.update(row).eq("tenant_id", tenantId).eq("id", id) : table.insert({ ...row, tenant_id: tenantId })
    : table.delete().eq("tenant_id", tenantId).eq("id", id ?? "");
  const { data, error } = await operation.select("id").maybeSingle();
  return { id: data?.id ?? null, code: error?.code ?? null };
}
type BusinessHours = Pick<Tables<"business_hours">, "day_of_week" | "opens_at" | "closes_at" | "is_closed">[];
type AvailabilityRows = {
  staffCount: number;
  resourceCount: number;
  closureCount: number;
  firstClosure?: Pick<Tables<"business_closures">, "starts_at" | "ends_at" | "reason">;
  hours: BusinessHours;
};

type TimeRange = Pick<Tables<"shifts">, "starts_at" | "ends_at">;
export type ScheduleRows = {
  staff: (Pick<Tables<"staff_members">, "id" | "full_name"> & {
    shifts: (TimeRange & { id: string; breaks: TimeRange[] })[];
    leaves: Pick<Tables<"leaves">, "starts_on" | "ends_on">[];
  })[];
  closures: TimeRange[];
  hours: BusinessHours;
};

// each branch keeps its own week, so the hours always come from one branch
function businessHours(supabase: Supabase, tenantId: string, branchId: string | null) {
  return supabase.from("business_hours").select("day_of_week, opens_at, closes_at, is_closed")
    .eq("tenant_id", tenantId).match(inBranch(branchId));
}

export async function readSchedule(
  supabase: Supabase,
  tenantId: string,
  week: { start: string; end: string; firstDate: string; lastDate: string },
  branchId: string | null,
  staffId?: string,
): Promise<ScheduleRows | null> {
  const roster = supabase.from("staff_members")
    .select("id, full_name, shifts!shifts_staff_fkey(id, starts_at, ends_at, breaks!breaks_shift_fkey(starts_at, ends_at)), leaves!leaves_staff_fkey(starts_on, ends_on)")
    .eq("tenant_id", tenantId).eq("active", true).match(inBranch(branchId))
    .lt("shifts.starts_at", week.end).gt("shifts.ends_at", week.start)
    .eq("leaves.approved", true).lte("leaves.starts_on", week.lastDate).gte("leaves.ends_on", week.firstDate)
    .order("sort_order").order("id")
    .order("starts_at", { referencedTable: "shifts" })
    .order("starts_at", { referencedTable: "shifts.breaks" });
  const [staff, closures, hours] = await Promise.all([
    staffId ? roster.eq("id", staffId) : roster,
    supabase.from("business_closures").select("starts_at, ends_at")
      .eq("tenant_id", tenantId).lt("starts_at", week.end).gt("ends_at", week.start),
    businessHours(supabase, tenantId, branchId),
  ]);
  if (staff.error || closures.error || hours.error) return null;
  return { staff: staff.data, closures: closures.data, hours: hours.data };
}

export async function readAvailabilityMetrics(
  supabase: Supabase,
  tenantId: string,
  weekStart: string,
  weekEnd: string,
  now: string,
  branchId: string | null,
): Promise<AvailabilityRows | null> {
  const [staff, resources, closures, hours] = await Promise.all([
    supabase.from("staff_members")
      .select("id, shifts!shifts_staff_fkey!inner(id)", { count: "exact", head: true })
      .eq("tenant_id", tenantId).eq("active", true).match(inBranch(branchId))
      .lt("shifts.starts_at", weekEnd).gt("shifts.ends_at", weekStart),
    supabase.from("resources").select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId).eq("active", true).match(inBranch(branchId)),
    supabase.from("business_closures")
      .select("starts_at, ends_at, reason", { count: "exact" })
      .eq("tenant_id", tenantId).gt("ends_at", now)
      .order("starts_at").order("id").limit(1),
    businessHours(supabase, tenantId, branchId),
  ]);
  if (staff.error || resources.error || closures.error || hours.error ||
      staff.count === null || resources.count === null || closures.count === null) {
    return null;
  }

  return {
    staffCount: staff.count,
    resourceCount: resources.count,
    closureCount: closures.count,
    firstClosure: closures.data[0],
    hours: hours.data,
  };
}
