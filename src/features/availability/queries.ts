import "server-only";
import type { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/database.types";

type Supabase = Awaited<ReturnType<typeof createClient>>;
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

function businessHours(supabase: Supabase, tenantId: string) {
  return supabase.from("business_hours").select("day_of_week, opens_at, closes_at, is_closed")
    .eq("tenant_id", tenantId);
}

export async function readSchedule(
  supabase: Supabase,
  tenantId: string,
  week: { start: string; end: string; firstDate: string; lastDate: string },
): Promise<ScheduleRows | null> {
  const [staff, closures, hours] = await Promise.all([
    supabase.from("staff_members")
      .select("id, full_name, shifts!shifts_staff_fkey(id, starts_at, ends_at, breaks!breaks_shift_fkey(starts_at, ends_at)), leaves!leaves_staff_fkey(starts_on, ends_on)")
      .eq("tenant_id", tenantId).eq("active", true)
      .lt("shifts.starts_at", week.end).gt("shifts.ends_at", week.start)
      .eq("leaves.approved", true).lte("leaves.starts_on", week.lastDate).gte("leaves.ends_on", week.firstDate)
      .order("sort_order").order("id")
      .order("starts_at", { referencedTable: "shifts" })
      .order("starts_at", { referencedTable: "shifts.breaks" }),
    supabase.from("business_closures").select("starts_at, ends_at")
      .eq("tenant_id", tenantId).lt("starts_at", week.end).gt("ends_at", week.start),
    businessHours(supabase, tenantId),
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
): Promise<AvailabilityRows | null> {
  const [staff, resources, closures, hours] = await Promise.all([
    supabase.from("staff_members")
      .select("id, shifts!shifts_staff_fkey!inner(id)", { count: "exact", head: true })
      .eq("tenant_id", tenantId).eq("active", true)
      .lt("shifts.starts_at", weekEnd).gt("shifts.ends_at", weekStart),
    supabase.from("resources").select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId).eq("active", true),
    supabase.from("business_closures")
      .select("starts_at, ends_at, reason", { count: "exact" })
      .eq("tenant_id", tenantId).gt("ends_at", now)
      .order("starts_at").order("id").limit(1),
    businessHours(supabase, tenantId),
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
