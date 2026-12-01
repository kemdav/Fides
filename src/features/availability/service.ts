import "server-only";
import { buildWeeklyHoursArray } from "@/lib/booking/availability";
import { getManilaWeekDays, MANILA_TIMEZONE } from "@/lib/date-utils";
import { manilaMidnight } from "@/lib/manila";
import type { TenantAccess } from "@/lib/merchant/access";
import { fail, ok } from "@/lib/result";
import type { ActionResult } from "@/lib/result";
import type { createClient } from "@/lib/supabase/server";
import type { TenantData } from "@/lib/supabase/queries";
import { readAvailabilityMetrics } from "./queries";

export type AvailabilityMetrics = {
  staffCount: number;
  resourceCount: number;
  closureCount: number;
  closureCaption: string;
  closingDays: string[];
};

const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const closureDate = new Intl.DateTimeFormat("en-PH", {
  timeZone: MANILA_TIMEZONE,
  month: "short",
  day: "numeric",
  year: "numeric",
});

export async function loadAvailabilityMetrics(
  supabase: Awaited<ReturnType<typeof createClient>>,
  access: TenantAccess,
  hoursFallback: Pick<TenantData, "hours_mon_fri" | "hours_sat" | "hours_sun">,
): Promise<ActionResult<AvailabilityMetrics>> {
  const now = new Date().toISOString();
  const monday = getManilaWeekDays(now).find(({ day }) => day === "Mon");
  if (!monday) return fail("INTERNAL", "Availability metrics could not be loaded.");

  const weekStart = manilaMidnight(`${monday.dateKey}T00:00:00+08:00`);
  const weekEnd = manilaMidnight(weekStart, -7);
  const rows = await readAvailabilityMetrics(supabase, access.tenantId, weekStart, weekEnd, now);
  if (!rows) return fail("INTERNAL", "Availability metrics could not be loaded.");

  const hours = buildWeeklyHoursArray(
    rows.hours.map((row) => ({
      dayOfWeek: row.day_of_week,
      opensAt: row.opens_at,
      closesAt: row.closes_at,
      isClosed: row.is_closed,
    })),
    { monFri: hoursFallback.hours_mon_fri, sat: hoursFallback.hours_sat, sun: hoursFallback.hours_sun },
  );
  const first = rows.firstClosure;
  const closureCaption = first
    ? [
        Date.parse(first.starts_at) <= Date.parse(now)
          ? `In progress until ${closureDate.format(new Date(first.ends_at))}`
          : closureDate.format(new Date(first.starts_at)),
        first.reason?.trim(),
      ].filter(Boolean).join(" · ")
    : "No upcoming business closures";

  return ok({
    staffCount: rows.staffCount,
    resourceCount: rows.resourceCount,
    closureCount: rows.closureCount,
    closureCaption,
    closingDays: weekdays.filter((_, index) => hours[index] === "closed"),
  });
}
