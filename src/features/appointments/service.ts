import "server-only";
import { formatTimeManila, mapDbSourceToUi, mapDbStatusToUi } from "@/lib/date-utils";
import { manilaMidnight } from "@/lib/manila";
import { getActiveStaffForProfile } from "@/lib/merchant/staff-profile";
import { readPaged } from "@/lib/paging";
import { searchTerm } from "@/lib/search";
import type { createClient } from "@/lib/supabase/server";
import {
  APPOINTMENT_PAGE_SIZE,
  CALENDAR_LIMIT,
  CALENDAR_MAX_DAYS,
  type AppointmentCounts,
  type AppointmentItem,
  type AppointmentPage,
  type AppointmentStatusFilter,
  type AppointmentWhen,
  type CalendarData,
} from "./model";
import { selectedBranchId } from "@/features/branches/service";
import { countAppointments, readAppointments, readStaffName, type AppointmentFilter } from "./queries";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type Row = Awaited<ReturnType<typeof readAppointments>>[number];

/** who is looking. `tenantId` and `role` must come from the tenant guard */
export type Viewer = { tenantId: string; userId: string; role: string };

type Scope = {
  /** the staff member whose appointments may be shown, or null for everyone's */
  staffId: string | null;
  staffName: string | null;
  isStaff: boolean;
};

/** staff only ever see their own schedule, whatever the request asks for */
export async function resolveScope(supabase: Supabase, viewer: Viewer, requestedStaffId: string | null): Promise<Scope | null> {
  if (viewer.role === "staff") {
    const own = await getActiveStaffForProfile(viewer.tenantId, viewer.userId);
    return own ? { staffId: own.id, staffName: own.full_name, isStaff: true } : null;
  }
  const staffName = requestedStaffId ? await readStaffName(supabase, viewer.tenantId, requestedStaffId) : null;
  return { staffId: requestedStaffId, staffName, isStaff: false };
}

const STATUSES: Record<AppointmentStatusFilter, ("confirmed" | "pending_approval" | "checked_in")[] | null> = {
  All: null,
  Confirmed: ["confirmed"],
  "Pending approval": ["pending_approval"],
  "Check In": ["checked_in"],
};

/** "Mon, Nov 30", with the year when it is not this one */
function dayLabel(at: string): string {
  const year = (value: Date) => value.toLocaleDateString("en-US", { timeZone: "Asia/Manila", year: "numeric" });
  const date = new Date(at);
  return date.toLocaleDateString("en-US", {
    timeZone: "Asia/Manila",
    weekday: "short",
    month: "short",
    day: "numeric",
    year: year(date) === year(new Date()) ? undefined : "numeric",
  });
}

function toItem(row: Row, scope: Scope): AppointmentItem[] {
  if (!row.id || !row.starts_at) return [];
  return [
    {
      id: row.id,
      date: dayLabel(row.starts_at),
      time: formatTimeManila(row.starts_at),
      customer: row.customer_name ?? (scope.isStaff ? null : row.noted_name) ?? "Guest Customer",
      service: row.first_service?.trim() || "Signature Service",
      staff: scope.staffName ?? (row.staff_name?.trim() || "Unassigned"),
      source: mapDbSourceToUi(row.source),
      status: mapDbStatusToUi(row.status),
      startsAt: row.starts_at,
      staffScheduleMatch: Boolean(scope.staffId && !scope.isStaff),
    },
  ];
}

function filterFor(viewer: Viewer, scope: Scope, query: string, status: AppointmentStatusFilter, branchId: string | null): AppointmentFilter {
  return { tenantId: viewer.tenantId, staffId: scope.staffId, term: searchTerm(query), statuses: STATUSES[status], from: null, before: null, branchId };
}

export async function loadAppointmentPage(
  supabase: Supabase,
  viewer: Viewer,
  scope: Scope | null,
  input: { query: string; status: AppointmentStatusFilter; when: AppointmentWhen; page: number }
): Promise<AppointmentPage> {
  if (!scope) return { rows: [], total: 0, page: 1, pages: 1 };
  const today = manilaMidnight(new Date().toISOString());
  const filter = filterFor(viewer, scope, input.query, input.status, await selectedBranchId(viewer.tenantId, viewer.userId));
  if (input.when === "upcoming") filter.from = today;
  if (input.when === "past") filter.before = today;
  const result = await readPaged(
    input.page,
    APPOINTMENT_PAGE_SIZE,
    () => countAppointments(supabase, filter),
    // what is next comes first. history reads from the most recent back
    (first, last) => readAppointments(supabase, filter, input.when !== "upcoming", first, last)
  );
  return { ...result, rows: result.rows.flatMap((row) => toItem(row, scope)) };
}

export async function loadCalendar(
  supabase: Supabase,
  viewer: Viewer,
  scope: Scope | null,
  input: { query: string; status: AppointmentStatusFilter; from: string; to: string }
): Promise<CalendarData> {
  const span = Date.parse(input.to) - Date.parse(input.from);
  if (!scope || span <= 0 || span > CALENDAR_MAX_DAYS * 86_400_000) return { rows: [], partial: false };
  const filter = { ...filterFor(viewer, scope, input.query, input.status, await selectedBranchId(viewer.tenantId, viewer.userId)), from: input.from, before: input.to };
  // one more than shown, to know whether any were left out
  const rows = await readAppointments(supabase, filter, false, 0, CALENDAR_LIMIT - 1);
  return { rows: rows.flatMap((row) => toItem(row, scope)), partial: rows.length === CALENDAR_LIMIT };
}

export async function loadAppointmentCounts(supabase: Supabase, viewer: Viewer, scope: Scope | null): Promise<AppointmentCounts> {
  if (!scope) return { today: 0, awaiting: 0, checkedIn: 0, completedToday: 0 };
  const now = new Date().toISOString();
  const everything = filterFor(viewer, scope, "", "All", await selectedBranchId(viewer.tenantId, viewer.userId));
  const today = { ...everything, from: manilaMidnight(now), before: manilaMidnight(now, -1) };
  const count = (filter: AppointmentFilter) => countAppointments(supabase, filter);
  const [todayCount, awaiting, checkedIn, completedToday] = await Promise.all([
    count(today),
    // only requests that can still be approved, the same ones the upcoming list shows
    count({ ...everything, from: manilaMidnight(now), statuses: ["pending_approval"] }),
    count({ ...today, statuses: ["checked_in", "in_service"] }),
    count({ ...today, statuses: ["completed"] }),
  ]);
  return { today: todayCount, awaiting, checkedIn, completedToday };
}
