import type {
  AvailableDayDto,
  AvailableSlotsResultDto,
  BookablePackageDto,
  BookableStaffDto,
  BookingAddonDto,
  BookingConflictCode,
  BookingRulesDto,
  BookingServiceDto,
  ConflictPreviewDto,
  OpeningHoursWindowDto,
  TimeSlotDto,
} from "./dtos.ts";
import { resolveBookingCatalogSelection } from "./pricing.ts";

export interface AvailabilityBusinessHour {
  dayOfWeek: number;
  opensAt: string;
  closesAt: string;
  isClosed: boolean;
}

export interface AvailabilityClosure {
  startsAt: string;
  endsAt: string;
}

export interface AvailabilityBreak {
  startsAt: string;
  endsAt: string;
}

export interface AvailabilityShift {
  id: string;
  staffId: string;
  startsAt: string;
  endsAt: string;
  breaks: AvailabilityBreak[];
}

export interface AvailabilityLeave {
  staffId: string;
  startsOn: string;
  endsOn: string;
}

export interface AvailabilityBusyInterval {
  staffId: string;
  assignedStaffIds: string[];
  startsAt: string;
  endsAt: string;
}

export interface AvailabilityResource {
  id: string;
  capacity: number;
  /** services this resource can be booked for */
  serviceIds: string[];
}

/** a stretch of time an existing booking holds a resource */
export interface AvailabilityResourceHold {
  resourceId: string;
  startsAt: string;
  endsAt: string;
}

/** a stretch of time a resource cannot be booked at all */
export interface AvailabilityResourceClosure {
  resourceId: string;
  startsAt: string;
  endsAt: string;
}

export interface WeeklyOpeningHoursFallback {
  monFri: string | null;
  sat: string | null;
  sun: string | null;
}

export interface AvailabilityContext {
  timezone: string;
  rules: BookingRulesDto;
  services: BookingServiceDto[];
  packages?: BookablePackageDto[];
  addons: BookingAddonDto[];
  staff: BookableStaffDto[];
  businessHours: AvailabilityBusinessHour[];
  weeklyOpeningHoursFallback: WeeklyOpeningHoursFallback;
  businessClosures: AvailabilityClosure[];
  shifts: AvailabilityShift[];
  leaves: AvailabilityLeave[];
  busyIntervals: AvailabilityBusyInterval[];
  /** absent when the business does not use resources */
  resources?: AvailabilityResource[];
  resourceHolds?: AvailabilityResourceHold[];
  resourceClosures?: AvailabilityResourceClosure[];
}

export type ShiftScheduleMode = "fallback_to_business_hours" | "strict_shifts";

export interface ComputeAvailableSlotsQuery {
  serviceId?: string | null;
  extraServiceIds?: readonly string[];
  packageIds?: readonly string[];
  addonIds?: readonly string[];
  staffId?: string | null;
  fromDate: string;
  toDate: string;
}

export interface EvaluateConflictQuery {
  serviceId?: string | null;
  extraServiceIds?: readonly string[];
  packageIds?: readonly string[];
  addonIds?: readonly string[];
  staffId?: string | null;
  startsAt: string;
}

export interface AvailabilityOptions {
  now?: Date;
  shiftMode?: ShiftScheduleMode;
}

interface TimeInterval {
  startMs: number;
  endMs: number;
}

interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: number;
}

const DEFAULT_TIMEZONE = "Asia/Manila";
const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * 60_000;

const NON_SERVICE_ROLE_PATTERN =
  /\b(admin|administrat\w*|manage\w*|owner|front desk|reception\w*|coordinator|cashier|accountant|secretary|assistant manager)\b/i;

const WEEKDAY_INDEX_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export function isValidIanaTimezone(timezone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

/**
 * Resolves an IANA timezone name from `tenants.timezone` or display strings such as
 * `"Asia/Manila (UTC+08:00)"`, falling back to `"Asia/Manila"`.
 */
export function normalizeTimezone(
  tenantTimezone?: string | null,
  settingsTimeZone?: string | null
): string {
  const candidates = [tenantTimezone, settingsTimeZone];
  for (const raw of candidates) {
    if (!raw) continue;
    const stripped = raw.replace(/\s*\(UTC[^)]*\)\s*$/i, "").trim();
    if (stripped && isValidIanaTimezone(stripped)) {
      return stripped;
    }
  }
  return DEFAULT_TIMEZONE;
}

export function getZonedParts(date: Date, timezone: string): ZonedParts {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    weekday: "short",
    hourCycle: "h23",
  }).formatToParts(date);

  const values: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      values[part.type] = part.value;
    }
  }

  return {
    year: Number(values.year ?? 1970),
    month: Number(values.month ?? 1),
    day: Number(values.day ?? 1),
    hour: Number(values.hour ?? 0),
    minute: Number(values.minute ?? 0),
    second: Number(values.second ?? 0),
    weekday: WEEKDAY_INDEX_MAP[values.weekday ?? ""] ?? 0,
  };
}

export function getDateKeyInTimezone(date: Date, timezone: string): string {
  const parts = getZonedParts(date, timezone);
  return `${String(parts.year).padStart(4, "0")}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const date = new Date(`${dateKey}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function getWeekdayForDateKey(dateKey: string): number {
  return new Date(`${dateKey}T12:00:00Z`).getUTCDay();
}

export function zonedDateTimeToUtc(
  dateKey: string,
  minutesFromMidnight: number,
  timezone: string
): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) {
    throw new Error(`Invalid calendar date key: ${dateKey}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hours = Math.floor(minutesFromMidnight / 60);
  const minutes = minutesFromMidnight % 60;
  const nominal = Date.UTC(year, month - 1, day, hours, minutes, 0);
  let candidate = new Date(nominal);

  for (let pass = 0; pass < 2; pass += 1) {
    const local = getZonedParts(candidate, timezone);
    const localAsUtc = Date.UTC(
      local.year,
      local.month - 1,
      local.day,
      local.hour,
      local.minute,
      local.second
    );
    candidate = new Date(nominal - (localAsUtc - candidate.getTime()));
  }

  return candidate;
}

export function formatTimeLabel(date: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(date);

  const hour = parts.find((part) => part.type === "hour")?.value ?? "12";
  const minute = parts.find((part) => part.type === "minute")?.value ?? "00";
  const period =
    parts.find((part) => part.type === "dayPeriod")?.value?.toUpperCase() ?? "AM";

  return `${hour}:${minute} ${period}`;
}

export function parseTimeLabelToMinutes(label: string): number | null {
  const match = /^(\d{1,2}):([0-5]\d)(?::[0-5]\d)?\s*(AM|PM)?$/i.exec(
    label.trim()
  );
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  const period = match[3];
  if (period ? hour < 1 || hour > 12 : hour > 23) return null;
  const hour24 = period
    ? (hour % 12) + (/pm/i.test(period) ? 12 : 0)
    : hour;
  return hour24 * 60 + minute;
}

export function parseOpeningHoursString(
  hours: string | null | undefined
): OpeningHoursWindowDto {
  if (!hours) return null;
  if (/\bclosed\b/i.test(hours)) return "closed";
  const parts = hours.split(/\s*[-–—]\s*|\s+to\s+/i);
  if (parts.length !== 2) return null;
  const opens = parseTimeLabelToMinutes(parts[0] ?? "");
  const closes = parseTimeLabelToMinutes(parts[1] ?? "");
  if (opens === null || closes === null || opens >= closes) return null;
  return { opensMinutes: opens, closesMinutes: closes };
}

export function buildWeeklyHoursArray(
  businessHours: readonly AvailabilityBusinessHour[],
  fallback: WeeklyOpeningHoursFallback
): OpeningHoursWindowDto[] {
  const byDay = new Map<number, AvailabilityBusinessHour>();
  for (const row of businessHours) {
    byDay.set(row.dayOfWeek, row);
  }

  return Array.from({ length: 7 }, (_, weekday) => {
    const row = byDay.get(weekday);
    if (row) {
      if (row.isClosed) return "closed";
      const opensMinutes = parseTimeLabelToMinutes(row.opensAt);
      const closesMinutes = parseTimeLabelToMinutes(row.closesAt);
      if (
        opensMinutes !== null &&
        closesMinutes !== null &&
        opensMinutes < closesMinutes
      ) {
        return { opensMinutes, closesMinutes };
      }
    }

    if (weekday === 0) return parseOpeningHoursString(fallback.sun);
    if (weekday === 6) return parseOpeningHoursString(fallback.sat);
    return parseOpeningHoursString(fallback.monFri);
  });
}

export function isBookableServiceProvider(member: BookableStaffDto): boolean {
  return !member.title || !NON_SERVICE_ROLE_PATTERN.test(member.title);
}

/**
 * Safely validates `?service=` against the tenant's active service catalog.
 */
export function resolvePreselectedServiceId(
  candidateServiceId: string | null,
  services: readonly BookingServiceDto[]
): string | null {
  if (!candidateServiceId) return null;
  return services.some((service) => service.id === candidateServiceId)
    ? candidateServiceId
    : null;
}

/**
 * Safely validates `?package=` against the tenant's active package catalog.
 */
export function resolvePreselectedPackageId(
  candidatePackageId: string | null,
  packages: readonly BookablePackageDto[]
): string | null {
  if (!candidatePackageId) return null;
  return packages.some((pkg) => pkg.id === candidatePackageId)
    ? candidatePackageId
    : null;
}

export function mergeIntervals(intervals: readonly TimeInterval[]): TimeInterval[] {
  if (intervals.length === 0) return [];
  const sorted = [...intervals]
    .filter((interval) => interval.endMs > interval.startMs)
    .sort((a, b) => a.startMs - b.startMs);
  if (sorted.length === 0) return [];

  const merged: TimeInterval[] = [{ ...sorted[0] }];
  for (let index = 1; index < sorted.length; index += 1) {
    const current = sorted[index];
    const last = merged[merged.length - 1];
    if (current && last && current.startMs <= last.endMs) {
      last.endMs = Math.max(last.endMs, current.endMs);
    } else if (current) {
      merged.push({ ...current });
    }
  }
  return merged;
}

export function subtractIntervals(
  base: readonly TimeInterval[],
  blocked: readonly TimeInterval[]
): TimeInterval[] {
  const mergedBase = mergeIntervals(base);
  const mergedBlocked = mergeIntervals(blocked);
  if (mergedBase.length === 0 || mergedBlocked.length === 0) return mergedBase;

  const result: TimeInterval[] = [];
  for (const segment of mergedBase) {
    let cursor = segment.startMs;
    for (const block of mergedBlocked) {
      if (block.endMs <= cursor) continue;
      if (block.startMs >= segment.endMs) break;
      if (block.startMs > cursor) {
        result.push({ startMs: cursor, endMs: Math.min(block.startMs, segment.endMs) });
      }
      cursor = Math.max(cursor, block.endMs);
      if (cursor >= segment.endMs) break;
    }
    if (cursor < segment.endMs) {
      result.push({ startMs: cursor, endMs: segment.endMs });
    }
  }
  return result;
}

export function intersectIntervals(
  a: readonly TimeInterval[],
  b: readonly TimeInterval[]
): TimeInterval[] {
  const left = mergeIntervals(a);
  const right = mergeIntervals(b);
  const result: TimeInterval[] = [];

  for (const x of left) {
    for (const y of right) {
      const startMs = Math.max(x.startMs, y.startMs);
      const endMs = Math.min(x.endMs, y.endMs);
      if (endMs > startMs) {
        result.push({ startMs, endMs });
      }
    }
  }
  return mergeIntervals(result);
}

interface ResolvedSelection {
  selectedServices: BookingServiceDto[];
  selectedPackages: BookablePackageDto[];
  selectedAddons: BookingAddonDto[];
  totalDurationMinutes: number;
  bufferMinutes: number;
  totalPriceCents: number;
}

export function resolveBookingSelection(
  services: readonly BookingServiceDto[],
  addons: readonly BookingAddonDto[],
  serviceId: string | null | undefined,
  extraServiceIds: readonly string[] = [],
  addonIds: readonly string[] = [],
  packages: readonly BookablePackageDto[] = [],
  packageIds: readonly string[] = []
): ResolvedSelection | null {
  const combinedServiceIds = [
    ...(serviceId ? [serviceId] : []),
    ...extraServiceIds,
  ];
  const resolved = resolveBookingCatalogSelection(
    { services, packages, addons },
    {
      serviceIds: combinedServiceIds,
      packageIds,
      addonIds,
    }
  );
  if (!resolved.ok) return null;

  return {
    selectedServices: resolved.data.selectedServices,
    selectedPackages: resolved.data.selectedPackages,
    selectedAddons: resolved.data.selectedAddons,
    totalDurationMinutes: resolved.data.totalDurationMinutes,
    bufferMinutes: resolved.data.maxServiceBufferMinutes,
    totalPriceCents: resolved.data.totalPriceCents,
  };
}

export function resolveEligibleStaffForServices(
  staff: readonly BookableStaffDto[],
  selectedServices: readonly BookingServiceDto[],
  selectedPackages: readonly BookablePackageDto[] = []
): BookableStaffDto[] {
  const requiredRequirements: Array<{ eligibleStaffIds: readonly string[] }> = [
    ...selectedServices,
    ...selectedPackages.flatMap((pkg) => pkg.bundledServices),
  ];
  if (requiredRequirements.length === 0) return [];
  return staff.filter((member) =>
    requiredRequirements.every((item) =>
      item.eligibleStaffIds.length > 0
        ? item.eligibleStaffIds.includes(member.id)
        : isBookableServiceProvider(member)
    )
  );
}

function getParsedClosures(closures: readonly AvailabilityClosure[]): TimeInterval[] {
  return mergeIntervals(
    closures
      .map((closure) => ({
        startMs: Date.parse(closure.startsAt),
        endMs: Date.parse(closure.endsAt),
      }))
      .filter(
        (interval) =>
          Number.isFinite(interval.startMs) &&
          Number.isFinite(interval.endMs) &&
          interval.endMs > interval.startMs
      )
  );
}

function getBusinessOpenIntervalsForDay(
  dateKey: string,
  timezone: string,
  weeklyHours: readonly OpeningHoursWindowDto[],
  closures: readonly TimeInterval[]
): { isClosed: boolean; intervals: TimeInterval[] | null } {
  const weekday = getWeekdayForDateKey(dateKey);
  const window = weeklyHours[weekday] ?? null;

  if (window === "closed") {
    return { isClosed: true, intervals: [] };
  }

  if (window === null) {
    return { isClosed: false, intervals: null };
  }

  const openMs = zonedDateTimeToUtc(
    dateKey,
    window.opensMinutes,
    timezone
  ).getTime();
  const closeMs = zonedDateTimeToUtc(
    dateKey,
    window.closesMinutes,
    timezone
  ).getTime();

  const remaining = subtractIntervals(
    [{ startMs: openMs, endMs: closeMs }],
    closures
  );
  return {
    isClosed: remaining.length === 0,
    intervals: remaining,
  };
}

function getStaffWorkingIntervalsForDay(
  staffId: string,
  dateKey: string,
  timezone: string,
  businessOpen: { isClosed: boolean; intervals: TimeInterval[] | null },
  closures: readonly TimeInterval[],
  shifts: readonly AvailabilityShift[],
  leaves: readonly AvailabilityLeave[],
  shiftMode: ShiftScheduleMode
): TimeInterval[] {
  if (businessOpen.isClosed) return [];

  const isOnLeave = leaves.some(
    (leave) =>
      leave.staffId === staffId &&
      leave.startsOn <= dateKey &&
      leave.endsOn >= dateKey
  );
  if (isOnLeave) return [];

  const dayStartMs = zonedDateTimeToUtc(dateKey, 0, timezone).getTime();
  const dayEndMs = zonedDateTimeToUtc(dateKey, 24 * 60, timezone).getTime();

  const staffDayShifts = shifts.filter((shift) => {
    if (shift.staffId !== staffId) return false;
    const startMs = Date.parse(shift.startsAt);
    const endMs = Date.parse(shift.endsAt);
    return (
      Number.isFinite(startMs) &&
      Number.isFinite(endMs) &&
      endMs > dayStartMs &&
      startMs < dayEndMs
    );
  });

  if (staffDayShifts.length > 0) {
    const rawShiftIntervals: TimeInterval[] = [];
    const breakIntervals: TimeInterval[] = [];

    for (const shift of staffDayShifts) {
      const startMs = Math.max(dayStartMs, Date.parse(shift.startsAt));
      const endMs = Math.min(dayEndMs, Date.parse(shift.endsAt));
      if (endMs > startMs) {
        rawShiftIntervals.push({ startMs, endMs });
      }
      for (const pause of shift.breaks) {
        const pauseStart = Date.parse(pause.startsAt);
        const pauseEnd = Date.parse(pause.endsAt);
        if (
          Number.isFinite(pauseStart) &&
          Number.isFinite(pauseEnd) &&
          pauseEnd > pauseStart
        ) {
          breakIntervals.push({ startMs: pauseStart, endMs: pauseEnd });
        }
      }
    }

    let openBlocks = subtractIntervals(rawShiftIntervals, [
      ...breakIntervals,
      ...closures,
    ]);
    if (businessOpen.intervals !== null) {
      openBlocks = intersectIntervals(openBlocks, businessOpen.intervals);
    }
    return openBlocks;
  }

  if (shiftMode === "strict_shifts") {
    return [];
  }

  return businessOpen.intervals ?? [];
}

function getBusyIntervalsForStaff(
  staffId: string,
  busyIntervals: readonly AvailabilityBusyInterval[]
): TimeInterval[] {
  const result: TimeInterval[] = [];
  for (const item of busyIntervals) {
    const appliesToStaff =
      item.staffId === staffId || item.assignedStaffIds.includes(staffId);
    if (!appliesToStaff) continue;
    const startMs = Date.parse(item.startsAt);
    const endMs = Date.parse(item.endsAt);
    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs) {
      result.push({ startMs, endMs });
    }
  }
  return mergeIntervals(result);
}

function hasBusyConflict(
  slotStartMs: number,
  slotEndMs: number,
  bufferMs: number,
  staffBusyIntervals: readonly TimeInterval[]
): boolean {
  const candidateEndWithBuffer = slotEndMs + bufferMs;
  for (const busy of staffBusyIntervals) {
    const busyEndWithBuffer = busy.endMs + bufferMs;
    if (slotStartMs < busyEndWithBuffer && candidateEndWithBuffer > busy.startMs) {
      return true;
    }
  }
  return false;
}

function fitsWithinIntervals(
  slotStartMs: number,
  slotEndMs: number,
  workingIntervals: readonly TimeInterval[]
): boolean {
  return workingIntervals.some(
    (block) => slotStartMs >= block.startMs && slotEndMs <= block.endMs
  );
}

function fitsWithinAlignedSlotInterval(
  slotStartMs: number,
  slotEndMs: number,
  workingIntervals: readonly TimeInterval[],
  intervalMs: number
): boolean {
  return workingIntervals.some(
    (block) =>
      slotStartMs >= block.startMs &&
      slotEndMs <= block.endMs &&
      (slotStartMs - block.startMs) % intervalMs === 0
  );
}

/**
 * Computes available time slots for a date range (up to 31 days) in a pure,
 * deterministic way for both server actions and unit tests.
 */
export function computeAvailableSlots(
  context: AvailabilityContext,
  query: ComputeAvailableSlotsQuery,
  options: AvailabilityOptions = {}
): AvailableSlotsResultDto | null {
  const selection = resolveBookingSelection(
    context.services,
    context.addons,
    query.serviceId,
    query.extraServiceIds,
    query.addonIds,
    context.packages ?? [],
    query.packageIds ?? []
  );
  if (!selection) return null;

  const bufferMinutes = Math.max(
    selection.bufferMinutes,
    context.rules.defaultBufferMinutes
  );
  const bufferMs = bufferMinutes * MINUTE_MS;
  const durationMs = selection.totalDurationMinutes * MINUTE_MS;
  const intervalMs = Math.max(1, context.rules.slotIntervalMinutes) * MINUTE_MS;

  const now = options.now ?? new Date();
  const nowMs = now.getTime();
  const minLeadTimeMs =
    nowMs + Math.max(0, context.rules.bookingLeadTimeMinutes) * MINUTE_MS;
  const todayKey = getDateKeyInTimezone(now, context.timezone);
  const maxDateKey = addDaysToDateKey(
    todayKey,
    Math.max(0, context.rules.maxAdvanceDays)
  );

  const eligibleStaff = resolveEligibleStaffForServices(
    context.staff,
    selection.selectedServices,
    selection.selectedPackages
  );
  const requestedStaffId =
    query.staffId && query.staffId !== "any" ? query.staffId : null;
  const candidateStaff = requestedStaffId
    ? eligibleStaff.filter((member) => member.id === requestedStaffId)
    : eligibleStaff;

  const weeklyHours = buildWeeklyHoursArray(
    context.businessHours,
    context.weeklyOpeningHoursFallback
  );
  const closures = getParsedClosures(context.businessClosures);
  const shiftMode = options.shiftMode ?? "fallback_to_business_hours";
  const resourceGroups = resourceGroupsForSelection(context, selection);
  const busyByStaff = new Map(
    candidateStaff.map((member) => [
      member.id,
      getBusyIntervalsForStaff(member.id, context.busyIntervals),
    ])
  );

  const days: AvailableDayDto[] = [];
  for (
    let cursorDate = query.fromDate;
    cursorDate <= query.toDate;
    cursorDate = addDaysToDateKey(cursorDate, 1)
  ) {
    const isWithinBookingWindow =
      cursorDate >= todayKey && cursorDate <= maxDateKey;
    const businessOpen = getBusinessOpenIntervalsForDay(
      cursorDate,
      context.timezone,
      weeklyHours,
      closures
    );

    if (!isWithinBookingWindow || businessOpen.isClosed || candidateStaff.length === 0) {
      days.push({
        date: cursorDate,
        isClosed: businessOpen.isClosed,
        isWithinBookingWindow,
        hasAvailability: false,
        slots: [],
      });
      continue;
    }

    const slotsByStart = new Map<
      number,
      { startMs: number; endMs: number; staffIds: string[] }
    >();

    for (const member of candidateStaff) {
      const workingIntervals = getStaffWorkingIntervalsForDay(
        member.id,
        cursorDate,
        context.timezone,
        businessOpen,
        closures,
        context.shifts,
        context.leaves,
        shiftMode
      );
      if (workingIntervals.length === 0) continue;
      const memberBusy = busyByStaff.get(member.id) ?? [];

      for (const block of workingIntervals) {
        for (
          let slotStartMs = block.startMs;
          slotStartMs + durationMs <= block.endMs;
          slotStartMs += intervalMs
        ) {
          if (slotStartMs < minLeadTimeMs) continue;
          const slotEndMs = slotStartMs + durationMs;
          if (hasBusyConflict(slotStartMs, slotEndMs, bufferMs, memberBusy)) {
            continue;
          }
          if (resourcesFullBetween(context, resourceGroups, slotStartMs, slotEndMs)) {
            continue;
          }
          const existing = slotsByStart.get(slotStartMs);
          if (existing) {
            existing.staffIds.push(member.id);
          } else {
            slotsByStart.set(slotStartMs, {
              startMs: slotStartMs,
              endMs: slotEndMs,
              staffIds: [member.id],
            });
          }
        }
      }
    }

    const sortedSlots: TimeSlotDto[] = Array.from(slotsByStart.values())
      .sort((a, b) => a.startMs - b.startMs)
      .map((entry) => {
        const startDate = new Date(entry.startMs);
        const endDate = new Date(entry.endMs);
        return {
          startsAt: startDate.toISOString(),
          endsAt: endDate.toISOString(),
          startTimeLabel: formatTimeLabel(startDate, context.timezone),
          endTimeLabel: formatTimeLabel(endDate, context.timezone),
          available: true,
          availableStaffIds: entry.staffIds,
        };
      });

    days.push({
      date: cursorDate,
      isClosed: false,
      isWithinBookingWindow: true,
      hasAvailability: sortedSlots.length > 0,
      slots: sortedSlots,
    });
  }

  return {
    timezone: context.timezone,
    totalDurationMinutes: selection.totalDurationMinutes,
    bufferMinutes,
    totalPriceCents: selection.totalPriceCents,
    days,
  };
}

/**
 * For every selected service that has resources linked to it, the resources it can use.
 * A service nobody linked a resource to needs none, so it adds no group.
 */
function resourceGroupsForSelection(
  context: AvailabilityContext,
  selection: ResolvedSelection
): AvailabilityResource[][] {
  const resources = context.resources ?? [];
  if (resources.length === 0) return [];
  const serviceIds = new Set([
    ...selection.selectedServices.map((service) => service.id),
    ...selection.selectedPackages.flatMap((pkg) => pkg.bundledServiceIds),
  ]);
  const groups: AvailabilityResource[][] = [];
  for (const serviceId of serviceIds) {
    const group = resources.filter((resource) => resource.serviceIds.includes(serviceId));
    if (group.length > 0) groups.push(group);
  }
  return groups;
}

/** true when some selected service has no resource with a place left in that time */
function resourcesFullBetween(
  context: AvailabilityContext,
  groups: readonly AvailabilityResource[][],
  startMs: number,
  endMs: number
): boolean {
  if (groups.length === 0) return false;
  const holds = context.resourceHolds ?? [];
  const closures = context.resourceClosures ?? [];
  return groups.some((group) =>
    group.every((resource) => {
      const blocked = closures.some(
        (closure) =>
          closure.resourceId === resource.id &&
          Date.parse(closure.startsAt) < endMs &&
          Date.parse(closure.endsAt) > startMs
      );
      if (blocked) return true;
      const used = holds.filter(
        (hold) =>
          hold.resourceId === resource.id &&
          Date.parse(hold.startsAt) < endMs &&
          Date.parse(hold.endsAt) > startMs
      ).length;
      return used >= resource.capacity;
    })
  );
}

function buildConflictResult(
  hasConflict: boolean,
  reasonCode: BookingConflictCode | null,
  message: string | null,
  assignedStaffId: string | null,
  startsAt: string,
  endsAt: string,
  totalDurationMinutes: number,
  bufferMinutes: number,
  totalPriceCents: number
): ConflictPreviewDto {
  return {
    hasConflict,
    reasonCode,
    message,
    assignedStaffId,
    startsAt,
    endsAt,
    totalDurationMinutes,
    bufferMinutes,
    totalPriceCents,
  };
}

/**
 * Evaluates whether a specific `(service, staff, startsAt)` selection has any
 * booking-window, lead-time, schedule, or overlap conflict.
 */
export function evaluateAppointmentConflict(
  context: AvailabilityContext,
  query: EvaluateConflictQuery,
  options: AvailabilityOptions = {}
): ConflictPreviewDto {
  const startMs = Date.parse(query.startsAt);
  if (!Number.isFinite(startMs)) {
    return buildConflictResult(
      true,
      "INVALID_TIME",
      "Choose a valid date and time.",
      null,
      query.startsAt,
      query.startsAt,
      0,
      context.rules.defaultBufferMinutes,
      0
    );
  }

  const selection = resolveBookingSelection(
    context.services,
    context.addons,
    query.serviceId,
    query.extraServiceIds,
    query.addonIds,
    context.packages ?? [],
    query.packageIds ?? []
  );

  if (!selection) {
    return buildConflictResult(
      true,
      "SERVICE_UNAVAILABLE",
      "The selected service, package, or add-on is no longer available.",
      null,
      new Date(startMs).toISOString(),
      new Date(startMs).toISOString(),
      0,
      context.rules.defaultBufferMinutes,
      0
    );
  }

  const bufferMinutes = Math.max(
    selection.bufferMinutes,
    context.rules.defaultBufferMinutes
  );
  const bufferMs = bufferMinutes * MINUTE_MS;
  const intervalMs = Math.max(1, context.rules.slotIntervalMinutes) * MINUTE_MS;
  const durationMs = selection.totalDurationMinutes * MINUTE_MS;
  const endMs = startMs + durationMs;
  const startsAtIso = new Date(startMs).toISOString();
  const endsAtIso = new Date(endMs).toISOString();

  const now = options.now ?? new Date();
  const nowMs = now.getTime();
  const todayKey = getDateKeyInTimezone(now, context.timezone);
  const maxDateKey = addDaysToDateKey(
    todayKey,
    Math.max(0, context.rules.maxAdvanceDays)
  );
  const slotDateKey = getDateKeyInTimezone(new Date(startMs), context.timezone);

  if (slotDateKey < todayKey || slotDateKey > maxDateKey) {
    return buildConflictResult(
      true,
      "OUTSIDE_BOOKING_WINDOW",
      "This date is outside the business booking window.",
      null,
      startsAtIso,
      endsAtIso,
      selection.totalDurationMinutes,
      bufferMinutes,
      selection.totalPriceCents
    );
  }

  const minLeadTimeMs =
    nowMs + Math.max(0, context.rules.bookingLeadTimeMinutes) * MINUTE_MS;
  if (startMs < minLeadTimeMs) {
    return buildConflictResult(
      true,
      "LEAD_TIME_VIOLATION",
      "This time does not meet the minimum advance notice requirement.",
      null,
      startsAtIso,
      endsAtIso,
      selection.totalDurationMinutes,
      bufferMinutes,
      selection.totalPriceCents
    );
  }

  const eligibleStaff = resolveEligibleStaffForServices(
    context.staff,
    selection.selectedServices,
    selection.selectedPackages
  );
  const requestedStaffId =
    query.staffId && query.staffId !== "any" ? query.staffId : null;

  if (
    !requestedStaffId &&
    context.rules.staffAssignmentMode === "specific_staff" &&
    eligibleStaff.length > 0
  ) {
    return buildConflictResult(
      true,
      "STAFF_UNAVAILABLE",
      "Please select a specific staff member for this service.",
      null,
      startsAtIso,
      endsAtIso,
      selection.totalDurationMinutes,
      bufferMinutes,
      selection.totalPriceCents
    );
  }

  const candidateStaff = requestedStaffId
    ? eligibleStaff.filter((member) => member.id === requestedStaffId)
    : eligibleStaff;

  if (candidateStaff.length === 0) {
    return buildConflictResult(
      true,
      "STAFF_UNAVAILABLE",
      "The selected staff member is unavailable for this service.",
      null,
      startsAtIso,
      endsAtIso,
      selection.totalDurationMinutes,
      bufferMinutes,
      selection.totalPriceCents
    );
  }

  if (
    resourcesFullBetween(context, resourceGroupsForSelection(context, selection), startMs, endMs)
  ) {
    return buildConflictResult(
      true,
      "SLOT_TAKEN",
      "A resource this service needs is fully booked at that time. Please choose another time.",
      null,
      startsAtIso,
      endsAtIso,
      selection.totalDurationMinutes,
      bufferMinutes,
      selection.totalPriceCents
    );
  }

  const weeklyHours = buildWeeklyHoursArray(
    context.businessHours,
    context.weeklyOpeningHoursFallback
  );
  const closures = getParsedClosures(context.businessClosures);
  const shiftMode = options.shiftMode ?? "fallback_to_business_hours";

  // An overnight shift or slot near midnight could start on slotDateKey; check both
  // slotDateKey and the day the slot ends in case a shift spans midnight.
  const endDateKey = getDateKeyInTimezone(new Date(endMs - 1), context.timezone);
  const dateKeysToCheck =
    endDateKey === slotDateKey ? [slotDateKey] : [slotDateKey, endDateKey];

  let anyScheduledStaff = false;
  let anyUnalignedSlot = false;

  for (const member of candidateStaff) {
    const memberWorkingIntervals = mergeIntervals(
      dateKeysToCheck.flatMap((dateKey) =>
        getStaffWorkingIntervalsForDay(
          member.id,
          dateKey,
          context.timezone,
          getBusinessOpenIntervalsForDay(
            dateKey,
            context.timezone,
            weeklyHours,
            closures
          ),
          closures,
          context.shifts,
          context.leaves,
          shiftMode
        )
      )
    );

    if (!fitsWithinIntervals(startMs, endMs, memberWorkingIntervals)) {
      continue;
    }

    anyScheduledStaff = true;
    const memberBusy = getBusyIntervalsForStaff(member.id, context.busyIntervals);
    if (hasBusyConflict(startMs, endMs, bufferMs, memberBusy)) {
      continue;
    }

    if (
      !fitsWithinAlignedSlotInterval(
        startMs,
        endMs,
        memberWorkingIntervals,
        intervalMs
      )
    ) {
      anyUnalignedSlot = true;
      continue;
    }

    return buildConflictResult(
      false,
      null,
      null,
      member.id,
      startsAtIso,
      endsAtIso,
      selection.totalDurationMinutes,
      bufferMinutes,
      selection.totalPriceCents
    );
  }

  if (anyUnalignedSlot) {
    return buildConflictResult(
      true,
      "INVALID_TIME",
      `Choose a start time aligned to the business ${context.rules.slotIntervalMinutes}-minute booking intervals.`,
      null,
      startsAtIso,
      endsAtIso,
      selection.totalDurationMinutes,
      bufferMinutes,
      selection.totalPriceCents
    );
  }

  if (anyScheduledStaff) {
    return buildConflictResult(
      true,
      "SLOT_TAKEN",
      "That time slot is no longer available. Please choose another time.",
      null,
      startsAtIso,
      endsAtIso,
      selection.totalDurationMinutes,
      bufferMinutes,
      selection.totalPriceCents
    );
  }

  return buildConflictResult(
    true,
    "STAFF_UNAVAILABLE",
    requestedStaffId
      ? "The selected staff member is unavailable at this time."
      : "No staff members are scheduled at this time.",
    null,
    startsAtIso,
    endsAtIso,
    selection.totalDurationMinutes,
    bufferMinutes,
    selection.totalPriceCents
  );
}

export const BOOKING_DAY_MS = DAY_MS;
