import "server-only";
import { buildWeeklyHoursArray } from "@/lib/booking/availability";
import { getManilaDateKey, getManilaWeekDays, MANILA_TIMEZONE } from "@/lib/date-utils";
import type { ManilaWeekDay } from "@/lib/date-utils";
import { manilaMidnight } from "@/lib/manila";
import type { TenantAccess } from "@/lib/merchant/access";
import { fail, ok } from "@/lib/result";
import type { ActionResult } from "@/lib/result";
import type { createClient } from "@/lib/supabase/server";
import type { TenantData } from "@/lib/supabase/queries";
import { selectedBranchId } from "@/features/branches/service";
import { readAvailabilityMetrics, readManagement, readSchedule, writeClosure, writeResource, writeResourceClosure, writeStaffLeave, writeStaffShift, writeWeeklyStaffShifts } from "./queries";
import type { WeeklyShiftRow } from "./queries";
import type { ScheduleRows } from "./queries";
import type { ScheduleCellView, ScheduleView, ShiftRange } from "./schedule-model";
import type { ManagementMutation, ScheduleFilter } from "./schema";
import { WEEKLY_SHIFT_WEEKS } from "./schema";
import type { AvailabilityManagementView, BusinessClosure } from "./management-model";

type HoursFallback = Pick<TenantData, "hours_mon_fri" | "hours_sat" | "hours_sun">;
type Supabase = Awaited<ReturnType<typeof createClient>>;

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
  const rows = await readAvailabilityMetrics(supabase, access.tenantId, weekStart, weekEnd, now, await selectedBranchId(access.tenantId, access.userId));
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

export async function loadManagement(supabase: Supabase, access: TenantAccess): Promise<ActionResult<AvailabilityManagementView>> {
  const rows = await readManagement(supabase, access.tenantId, await selectedBranchId(access.tenantId, access.userId));
  if (!rows) return fail("INTERNAL", "Resources and closures could not be loaded.");
  const now = Date.now();
  const toClosure = (row: { id: string; starts_at: string; ends_at: string; reason: string | null }): BusinessClosure => {
    const startTime = clock.format(new Date(row.starts_at));
    const endTime = clock.format(new Date(row.ends_at));
    const allDay = [row.starts_at, row.ends_at].every(
      (value) => new Date(value).toISOString() === manilaMidnight(value),
    );
    return {
      id: row.id,
      startDate: getManilaDateKey(row.starts_at),
      endDate: getManilaDateKey(allDay ? new Date(Date.parse(row.ends_at) - 1) : row.ends_at),
      startTime: allDay ? "09:00" : startTime,
      endTime: allDay ? "18:00" : endTime,
      allDay,
      reason: row.reason ?? "",
    };
  };
  const closures = rows.closures.map(toClosure);
  const resourceNames = new Map(rows.resources.map(({ id, name }) => [id, name]));
  // a business with several branches only lists the closures of the resources it can see here
  const resourceClosures = rows.resourceClosures.flatMap((row) => {
    const resourceName = resourceNames.get(row.resource_id);
    return resourceName === undefined ? [] : [{ ...toClosure(row), resourceId: row.resource_id, resourceName }];
  });
  const upcomingIds = new Set(rows.closures.filter((row) => Date.parse(row.ends_at) > now).map(({ id }) => id));
  return ok({
    services: rows.services,
    resources: rows.resources.map(({ id, name, type, capacity, active, service_resources }) => ({
      id, name, type, capacity, archived: !active, serviceIds: service_resources.map((link) => link.service_id),
    })),
    closures,
    resourceClosures,
    leaves: rows.leaves.map((row) => ({
      id: row.id, staffId: row.staff_id, staffName: row.staff_members?.full_name ?? "Staff member",
      startDate: row.starts_on, endDate: row.ends_on, reason: row.reason ?? "",
    })),
    upcoming: closures.filter(({ id }) => upcomingIds.has(id)),
  });
}

export function canEditAvailability(access: TenantAccess): boolean {
  return access.role === "owner" || access.role === "admin";
}

function toStoredRange({ start, end }: ShiftRange): StoredRange {
  return { starts_at: new Date(`${start}+08:00`).toISOString(), ends_at: new Date(`${end}+08:00`).toISOString() };
}

function toEditableRange(row: StoredRange): ShiftRange {
  const local = (value: string) => `${getManilaDateKey(value)}T${clock.format(new Date(value))}${new Date(value).toISOString().slice(16, 23)}`;
  return { start: local(row.starts_at), end: local(row.ends_at) };
}

function weeklyShiftRows(input: Extract<ManagementMutation, { operation: "saveWeeklyShift" }>): ActionResult<WeeklyShiftRow[]> {
  const monday = new Date(`${input.monday}T00:00:00Z`);
  if (monday.getUTCDay() !== 1 || (input.days.length && input.range.start === input.range.end)) {
    return fail("VALIDATION", "Choose a valid week and enter different shift start and end times.");
  }
  if (!input.days.length && !input.original) return fail("VALIDATION", "Select at least one working day.");
  const dateAt = (offset: number) => {
    const date = new Date(monday);
    date.setUTCDate(date.getUTCDate() + offset);
    return date.toISOString().slice(0, 10);
  };
  const selectedDays = new Set(input.days);
  const originalDays = new Set(input.original?.days);
  const allDays = new Set([...selectedDays, ...originalDays]);
  const rows: WeeklyShiftRow[] = [];
  for (let week = 0; week < (input.repeat ? WEEKLY_SHIFT_WEEKS : 1); week++) {
    for (const day of allDays) {
      const offset = week * 7 + day;
      const startDate = dateAt(offset);
      const original = input.original && originalDays.has(day) ? input.original.range : undefined;
      const originalRange = original ? {
        original_start: `${startDate}T${original.start}+08:00`,
        original_end: `${original.end < original.start ? dateAt(offset + 1) : startDate}T${original.end}+08:00`,
      } : undefined;
      if (!selectedDays.has(day)) {
        if (originalRange) rows.push({ starts_at: originalRange.original_start, ends_at: originalRange.original_end, breaks: [], remove: true });
        continue;
      }
      const instant = (time: string) => `${time < input.range.start ? dateAt(offset + 1) : startDate}T${time}+08:00`;
      const range = {
        starts_at: new Date(instant(input.range.start)).toISOString(),
        ends_at: new Date(instant(input.range.end)).toISOString(),
      };
      const breaks = input.breaks.map(({ start, end }) => ({
        starts_at: new Date(instant(start)).toISOString(),
        ends_at: new Date(instant(end)).toISOString(),
      }));
      if (breaks.some(({ starts_at, ends_at }) => starts_at >= ends_at || starts_at < range.starts_at || ends_at > range.ends_at)) {
        return fail("VALIDATION", "Each break must start and end within the shift.");
      }
      rows.push({ ...range, ...originalRange, breaks });
    }
  }
  return ok(rows);
}

export async function mutateManagement(
  supabase: Supabase, access: TenantAccess, input: ManagementMutation,
): Promise<ActionResult<void>> {
  if (!canEditAvailability(access)) return fail("FORBIDDEN", "Only owners and admins can edit availability.");

  let result: Awaited<ReturnType<typeof writeClosure>>;
  switch (input.operation) {
    case "saveWeeklyShift": {
      const rows = weeklyShiftRows(input);
      if (!rows.ok) return rows;
      result = await writeWeeklyStaffShifts(supabase, access.tenantId, input.staffId, rows.value);
      break;
    }
    case "saveShift": {
      const range = toStoredRange(input.range);
      const breaks = input.breaks.map(toStoredRange);
      if (range.starts_at >= range.ends_at) return fail("VALIDATION", "The shift must end after it starts.");
      if (breaks.some(({ starts_at, ends_at }) => starts_at >= ends_at || starts_at < range.starts_at || ends_at > range.ends_at)) {
        return fail("VALIDATION", "Each break must start and end within the shift.");
      }
      result = await writeStaffShift(supabase, access.tenantId, input.staffId, input.id, range, breaks);
      break;
    }
    case "addTimeOff":
    case "editTimeOff":
      if (input.startDate > input.endDate) return fail("VALIDATION", "The end date must be on or after the start date.");
      result = await writeStaffLeave(supabase, access.tenantId, input);
      break;
    case "saveResource":
    case "archiveResource":
      result = await writeResource(supabase, access.tenantId, input, await selectedBranchId(access.tenantId, access.userId));
      break;
    case "removeClosure":
      result = input.resourceId
        ? await writeResourceClosure(supabase, access.tenantId, input.id)
        : await writeClosure(supabase, access.tenantId, input.id);
      break;
    case "saveClosure": {
      const start = `${input.startDate}T${input.allDay ? "00:00" : input.startTime}:00+08:00`;
      const end = input.allDay
        ? manilaMidnight(midnight(input.endDate), -1)
        : `${input.endDate}T${input.endTime}:00+08:00`;
      if (input.endDate < input.startDate || Date.parse(end) <= Date.parse(start)) {
        return fail("VALIDATION", "The closure must end after it starts.");
      }
      result = input.resourceId
        ? await writeResourceClosure(supabase, access.tenantId, input.id, {
          resource_id: input.resourceId, starts_at: start, ends_at: end, reason: input.reason || null,
        })
        : await writeClosure(supabase, access.tenantId, input.id, {
          starts_at: start, ends_at: end, reason: input.reason || null,
        });
      break;
    }
  }

  if (result.code === "23505") return fail("CONFLICT", "An active resource already uses this name.");
  if (result.code === "23503") return fail("VALIDATION", input.operation === "addTimeOff" ? "This staff member is unavailable." : "One or more linked services are unavailable.");
  if (result.code === "22023") return fail("VALIDATION", "Check the shift and break times.");
  if (result.code === "23P01") return fail("CONFLICT", "A selected date overlaps another shift. Choose a different time or working day.");
  if (result.code === "42501") return fail("FORBIDDEN", "You do not have permission to make this change.");
  if (result.code === "P0002" || (!result.code && !result.id)) return fail("NOT_FOUND", "This record is no longer available.");
  if (result.code) return fail("INTERNAL", "The change could not be saved. Please try again.");
  return ok(undefined);
}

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
  staffId?: string,
): Promise<ActionResult<ScheduleView>> {
  const first = week.at(0);
  const last = week.at(-1);
  const error = "Staff shifts could not be loaded.";
  if (!first || !last) return fail("INTERNAL", error);
  const start = midnight(first.dateKey);
  const end = manilaMidnight(start, -7);
  const rows = await readSchedule(supabase, access.tenantId, {
    start, end, firstDate: first.dateKey, lastDate: last.dateKey,
  }, await selectedBranchId(access.tenantId, access.userId), staffId);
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
      shifts: canEditAvailability(access) ? member.shifts.map((shift) => ({
        ...toEditableRange(shift), id: shift.id, breaks: shift.breaks.map(toEditableRange),
      })) : [],
    })),
  });
}
