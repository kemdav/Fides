import "server-only";
import type { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/database.types";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type AvailabilityRows = {
  staffCount: number;
  resourceCount: number;
  closureCount: number;
  firstClosure?: Pick<Tables<"business_closures">, "starts_at" | "ends_at" | "reason">;
  hours: Pick<Tables<"business_hours">, "day_of_week" | "opens_at" | "closes_at" | "is_closed">[];
};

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
    supabase.from("business_hours").select("day_of_week, opens_at, closes_at, is_closed")
      .eq("tenant_id", tenantId),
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
