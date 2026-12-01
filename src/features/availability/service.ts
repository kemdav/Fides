import "server-only";
import { buildWeeklyHoursArray } from "@/lib/booking/availability";
import { getManilaWeekDays, MANILA_TIMEZONE } from "@/lib/date-utils";
import type { ManilaWeekDay } from "@/lib/date-utils";
import { manilaMidnight } from "@/lib/manila";
import type { TenantAccess } from "@/lib/merchant/access";
import { fail, ok } from "@/lib/result";
import type { ActionResult } from "@/lib/result";
import type { createClient } from "@/lib/supabase/server";
import type { TenantData } from "@/lib/supabase/queries";
import { readAvailabilityMetrics, readSchedule } from "./queries";
import type { ScheduleRows } from "./queries";
import type { ScheduleCellView, ScheduleView } from "./schedule-model";
import type { ScheduleFilter } from "./schema";

type HoursFallback = Pick<TenantData, "hours_mon_fri" | "hours_sat" | "hours_sun">;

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

function weeklyHours(rows: ScheduleRows["hours"], fallback: HoursFallback): ReturnType<typeof buildWeeklyHoursArray> {
  return buildWeeklyHoursArray(
    rows.map((row) => ({
      dayOfWeek: row.day_of_week,
      opensAt: row.opens_at,
      closesAt: row.closes_at,
      isClosed: row.is_closed,
    })),
    { monFri: fallback.hours_mon_fri, sat: fallback.hours_sat, sun: fallback.hours_sun },
  );
}

export async function loadAvailabilityMetrics(
  supabase: Awaited<ReturnType<typeof createClient>>,
  access: TenantAccess,
  hoursFallback: HoursFallback,
): Promise<ActionResult<AvailabilityMetrics>> {
  const now = new Date().toISOString();
  const monday = getManilaWeekDays(now).find(({ day }) => day === "Mon");
  if (!monday) return fail("INTERNAL", "Availability metrics could not be loaded.");

  const weekStart = manilaMidnight(`${monday.dateKey}T00:00:00+08:00`);
  const weekEnd = manilaMidnight(weekStart, -7);
  const rows = await readAvailabilityMetrics(supabase, access.tenantId, weekStart, weekEnd, now);
  if (!rows) return fail("INTERNAL", "Availability metrics could not be loaded.");

  const hours = weeklyHours(rows.hours, hoursFallback);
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

export function resolveScheduleWeek(filter: ScheduleFilter): ManilaWeekDay[] {
  return getManilaWeekDays(filter.week ? `${filter.week}T12:00:00+08:00` : undefined);
}

const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: MANILA_TIMEZONE,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

type Range = { start: number; end: number };
type StoredRange = ScheduleRows["closures"][number];

function clip(row: StoredRange, window: Range): Range | null {
  const start = Math.max(Date.parse(row.starts_at), window.start);
  const end = Math.min(Date.parse(row.ends_at), window.end);
  return start < end ? { start, end } : null;
}

function rangeLabel(range: Range, dayEnd: number): string {
  return `${clock.format(range.start)}–${range.end === dayEnd ? "24:00" : clock.format(range.end)}`;
}

function scheduleCell(
  member: ScheduleRows["staff"][number],
  day: { date: string; window: Range; closed: boolean; closures: Range[] },
): ScheduleCellView {
  const { date, window, closures } = day;
  const covers = (range: Range) => closures.some(({ start, end }) => start <= range.start && end >= range.end);
  const empty = { shifts: [], partialClosure: false };
  if (day.closed || covers(window)) return { status: "closed", ...empty };
  if (member.leaves.some(({ starts_on, ends_on }) => starts_on <= date && date <= ends_on)) {
    return { status: "leave", ...empty };
  }

  const scheduled = member.shifts.flatMap((shift) => {
    const range = clip(shift, window);
    return range ? [{ shift, range }] : [];
  });
  if (!scheduled.length) return { status: "off", ...empty };
  const available = scheduled.filter(({ range }) => !covers(range));
  if (!available.length) return { status: "closed", ...empty };

  return {
    status: "scheduled",
    shifts: available.map(({ shift, range }) => ({
      id: shift.id,
      hours: rangeLabel(range, window.end),
      breaks: shift.breaks.flatMap((pause) => {
        const piece = clip(pause, range);
        return piece ? [rangeLabel(piece, window.end)] : [];
      }),
    })),
    partialClosure: scheduled.some(({ range }) =>
      closures.some(({ start, end }) => start < range.end && range.start < end),
    ),
  };
}

function midnight(date: string): string {
  return manilaMidnight(`${date}T12:00:00+08:00`);
}

export async function loadSchedule(
  supabase: Awaited<ReturnType<typeof createClient>>,
  access: TenantAccess,
  week: ManilaWeekDay[],
  fallback: HoursFallback,
): Promise<ActionResult<ScheduleView>> {
  const first = week.at(0);
  const last = week.at(-1);
  const error = "Staff shifts could not be loaded.";
  if (!first || !last) return fail("INTERNAL", error);
  const start = midnight(first.dateKey);
  const end = manilaMidnight(start, -7);
  const rows = await readSchedule(supabase, access.tenantId, {
    start, end, firstDate: first.dateKey, lastDate: last.dateKey,
  });
  if (!rows) return fail("INTERNAL", error);

  const hours = weeklyHours(rows.hours, fallback);
  const days = week.map(({ dateKey }, index) => {
    const start = midnight(dateKey);
    const window = { start: Date.parse(start), end: Date.parse(manilaMidnight(start, -1)) };
    return {
      date: dateKey,
      window,
      closed: hours[(index + 1) % weekdays.length] === "closed",
      closures: rows.closures.flatMap((closure) => {
        const range = clip(closure, window);
        return range ? [range] : [];
      }),
    };
  });

  return ok({
    staff: rows.staff.map((member) => ({
      id: member.id,
      name: member.full_name,
      cells: days.map((day) => scheduleCell(member, day)),
    })),
  });
}
