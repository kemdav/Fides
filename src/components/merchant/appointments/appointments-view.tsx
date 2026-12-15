"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { canManageBookings, workspaceRoleFromLabel } from "@/lib/merchant/workspace-roles";
import { MerchantSidebar } from "../merchant-sidebar";
import { PlanUpgradeNotice } from "../plan-upgrade-notice";
import { useDashboardDetailLink } from "../use-dashboard-detail-link";
import { AppointmentDetailsModal } from "@/components/merchant/overview/appointment-details-modal";
import { Icon } from "@/components/admin/icon";
import { WarningDialogIcon } from "@/components/ui/warning-dialog-icon";
import { MetricCard } from "@/components/admin/metric-card";
import {
  PageContent,
  PageHeading,
  Surface,
} from "@/components/admin/primitives";
import { updateAppointmentStatusAction } from "@/app/actions/appointments";
import {
  NewAppointmentModal,
} from "@/components/merchant/new-appointment-modal";
import {
  WalkInModal,
} from "@/components/merchant/walk-in-modal";
import { EmptyState } from "@/components/ui/empty-state";
import { AppointmentStatusPill, statusText } from "@/components/merchant/appointment-status-pill";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { QrCheckInButton } from "@/components/merchant/appointments/qr-check-in-button";
import type {
  BookableAddonDto,
  BookablePackageDto,
  BookingRulesDto,
} from "@/lib/booking/dtos";
import type {
  AppointmentResourceOption,
  AppointmentServiceOption,
  AppointmentStaffOption,
} from "@/types/appointments";
import type { WalkInStaffOption } from "@/types/walk-ins";
import { SearchField } from "@/components/ui/search-field";
import { SelectField } from "@/components/ui/select-field";
import { statusFilterOptions } from "@/components/merchant/appointment-filter-options";
import { MetricGrid } from "@/components/ui/metric-grid";
import { Pager } from "@/components/ui/pager";
import type { AppointmentAllowance } from "@/features/plans/limits";
import { Spinner } from "@/components/ui/spinner";
import { useServerPage } from "@/components/ui/use-server-page";
import { appointmentCalendarAction, appointmentPageAction } from "@/app/actions/appointment-list";
import {
  whenOptions,
  type AppointmentItem,
  type AppointmentPage,
  type AppointmentStatusFilter,
  type AppointmentWhen,
  type CalendarData,
} from "@/features/appointments/model";
import { StackTable } from "@/components/ui/stack-table";

export type { AppointmentItem };

interface AppointmentsViewProps {
  businessName?: string;
  userName: string;
  userEmail: string;
  userRole: string;
  tenantId?: string;
  todayCount?: number;
  awaitingCount?: number;
  checkedInCount?: number;
  completedTodayCount?: number;
  initialPage?: AppointmentPage;
  allowance?: AppointmentAllowance;
  /** the schedule being shown, null for everyone's */
  staffId?: string | null;
  focusedStaffName?: string;
  basePath?: string;
  services?: AppointmentServiceOption[];
  packages?: BookablePackageDto[];
  addons?: BookableAddonDto[];
  staff?: AppointmentStaffOption[];
  resources?: AppointmentResourceOption[];
  bookingRules?: BookingRulesDto;
}

// ─── helpers ────────────────────────────────────────────────────────────────

/** Parse "10:30 AM" → minutes-since-midnight */
function parseTimeToMinutes(timeStr: string): number {
  const match = timeStr.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (!match) return 0;
  let h = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  const period = match[3].toUpperCase();
  if (period === "PM" && h !== 12) h += 12;
  if (period === "AM" && h === 12) h = 0;
  return h * 60 + m;
}

/** "10:30 AM" → "10:30" */
function formatTime24(timeStr: string): string {
  const mins = parseTimeToMinutes(timeStr);
  const h = Math.floor(mins / 60)
    .toString()
    .padStart(2, "0");
  const m = (mins % 60).toString().padStart(2, "0");
  return `${h}:${m}`;
}

function getWeekRange(anchor: Date): Date[] {
  const start = new Date(anchor);
  const day = start.getDay(); // 0 = Sun
  start.setDate(start.getDate() - day); // back to Sunday
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
}

function formatWeekLabel(dates: Date[]): string {
  const opts: Intl.DateTimeFormatOptions = {
    month: "long",
    day: "numeric",
    year: "numeric",
  };
  const start = dates[0].toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
  });
  const end = dates[6].toLocaleDateString("en-US", opts);
  return `${start} – ${end}`;
}

/** status → color tokens for calendar event blocks */
function statusColors(status: AppointmentItem["status"]) {
  switch (status) {
    case "Confirmed":
      return {
        bg: "bg-wash",
        border: "border-success",
        text: "text-success-deep",
        pill: "bg-wash text-success-deep border-success/40",
      };
    case "Check In":
      return {
        bg: "bg-info-bg",
        border: "border-info",
        text: "text-info",
        pill: "bg-info-bg text-info border-info/40",
      };
    case "Pending approval":
      return {
        bg: "bg-warn-bg",
        border: "border-warn-fg",
        text: "text-warn-fg",
        pill: "bg-warn-bg text-warn-fg border-warn-fg/40",
      };
    case "In service":
      return {
        bg: "bg-info-bg",
        border: "border-info",
        text: "text-info",
        pill: "bg-info-bg text-info border-info/40",
      };
    case "Completed":
      return {
        bg: "bg-mist",
        border: "border-line",
        text: "text-subtle",
        pill: "bg-mist text-subtle border-line",
      };
    case "Cancelled":
      return {
        bg: "bg-danger-bg",
        border: "border-danger",
        text: "text-danger",
        pill: "bg-danger-bg text-danger border-danger/40",
      };
    default:
      return {
        bg: "bg-mist",
        border: "border-line",
        text: "text-subtle",
        pill: "bg-mist text-subtle border-line",
      };
  }
}

// Calendar constants
const HOUR_HEIGHT = 64; // px per hour slot
const CAL_START_HOUR = 8; // 8:00 AM
const CAL_END_HOUR = 20; // 8:00 PM
const HOURS = Array.from(
  { length: CAL_END_HOUR - CAL_START_HOUR },
  (_, i) => CAL_START_HOUR + i,
);

/** warns from 90% of the monthly limit */
function AllowanceNotice({ allowance, basePath, canChangePlan }: { allowance?: AppointmentAllowance; basePath: string; canChangePlan: boolean }) {
  // a limit of 0 still has to be said; only an empty limit means unlimited
  if (!allowance || allowance.limit === null || allowance.used < allowance.limit * 0.9) return null;
  const reached = allowance.used >= allowance.limit;
  return (
    <PlanUpgradeNotice basePath={basePath} canChangePlan={canChangePlan}>
      {allowance.used.toLocaleString()} of {allowance.limit.toLocaleString()} appointments used this month.{" "}
      {reached
        ? "Online booking is paused until next month. You can still add phone bookings and walk-ins."
        : "Online booking pauses when the limit is reached."}
    </PlanUpgradeNotice>
  );
}

// ─── component ──────────────────────────────────────────────────────────────

const EMPTY_PAGE: AppointmentPage = { rows: [], total: 0, page: 1, pages: 1 };
const EMPTY_CALENDAR: CalendarData = { rows: [], partial: false };

export function AppointmentsView({
  businessName = "Bella Vita",
  userName,
  userEmail,
  userRole,
  tenantId,
  todayCount = 0,
  awaitingCount = 0,
  checkedInCount = 0,
  completedTodayCount = 0,
  initialPage = EMPTY_PAGE,
  staffId = null,
  allowance,
  focusedStaffName,
  basePath = "",
  services,
  packages,
  addons,
  staff,
  resources,
  bookingRules,
}: AppointmentsViewProps): React.JSX.Element {
  const router = useRouter();
  const bookingLink = useDashboardDetailLink("booking");
  const canManage = canManageBookings(workspaceRoleFromLabel(userRole));
  const [searchQuery, setSearchQuery] = React.useState("");
  const [filterStatus, setFilterStatus] = React.useState<AppointmentStatusFilter>("All");
  const [when, setWhen] = React.useState<AppointmentWhen>("upcoming");
  const [page, setPage] = React.useState(1);
  const [viewMode, setViewMode] = React.useState<"list" | "calendar">("list");
  const [calSubView, setCalSubView] = React.useState<
    "day" | "week" | "resources"
  >("day");
  const [calendarAnchor, setCalendarAnchor] = React.useState<Date>(
    () => new Date(),
  );
  const [selectedAppointmentId, setSelectedAppointmentId] = React.useState<string | null>(null);
  // opened by id: the list is paged, so the linked booking may not be on screen. the dialog checks access
  const linkedId = canManage && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(bookingLink.recordId ?? "") ? bookingLink.recordId : null;
  const detailAppointmentId = linkedId ?? selectedAppointmentId;
  const [cancelTarget, setCancelTarget] =
    React.useState<AppointmentItem | null>(null);
  const [isNewBookingOpen, setIsNewBookingOpen] = React.useState(false);
  const [isWalkInOpen, setIsWalkInOpen] = React.useState(false);
  const walkInStaff = React.useMemo<WalkInStaffOption[] | undefined>(
    () =>
      staff && staff.length > 0
        ? staff.map((member) => ({
            id: member.id,
            fullName: member.fullName,
            resourceLabel: "Staff",
            eligibleServicesLabel: "",
            isAvailableNow: true,
            nextAvailableLabel: "Available",
            nextAvailableIso: null,
          }))
        : undefined,
    [staff],
  );
  const [expandedAppointmentId, setExpandedAppointmentId] = React.useState<
    string | null
  >(null);
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);
  const [popoverItem, setPopoverItem] = React.useState<AppointmentItem | null>(
    null,
  );

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  // ── week navigation ──────────────────────────────────────────────────────
  const weekDates = React.useMemo(
    () => getWeekRange(calendarAnchor),
    [calendarAnchor],
  );
  const weekLabel = formatWeekLabel(weekDates);

  // ── data ─────────────────────────────────────────────────────────────────
  const scope = { tenantId: tenantId ?? "", staffId, query: searchQuery, status: filterStatus };
  const list = useServerPage(initialPage, { ...scope, when, page }, appointmentPageAction, {
    enabled: Boolean(tenantId),
    revision: initialPage,
  });
  const weekStart = new Date(weekDates[0]);
  weekStart.setHours(0, 0, 0, 0);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 7);
  // the calendar only ever loads the week on screen
  const calendar = useServerPage(
    EMPTY_CALENDAR,
    { ...scope, from: weekStart.toISOString(), to: weekEnd.toISOString() },
    appointmentCalendarAction,
    { enabled: Boolean(tenantId) && viewMode === "calendar", fetchOnMount: true, revision: initialPage }
  );
  const shown = viewMode === "calendar" ? calendar : list;
  const source = shown.data.rows;

  // a status chosen here shows at once, until fresh rows arrive
  const [overrides, setOverrides] = React.useState<Record<string, AppointmentItem["status"]>>({});
  const [overridden, setOverridden] = React.useState(source);
  if (source !== overridden) {
    setOverridden(source);
    setOverrides({});
  }
  const filtered = source.map((item) => (overrides[item.id] ? { ...item, status: overrides[item.id] } : item));

  const shiftWeek = (dir: -1 | 1) => {
    setCalendarAnchor((prev) => {
      const d = new Date(prev);
      d.setDate(d.getDate() + dir * 7);
      return d;
    });
  };
  const shiftDay = (dir: -1 | 1) => {
    setCalendarAnchor((prev) => {
      const d = new Date(prev);
      d.setDate(d.getDate() + dir);
      return d;
    });
  };

  // ── derive unique staff list from items ──────────────────────────────────
  const staffList = React.useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const item of filtered) {
      if (!seen.has(item.staff)) {
        seen.add(item.staff);
        list.push(item.staff);
      }
    }
    return list.length > 0 ? list : ["No Staff"];
  }, [filtered]);

  // ── action handlers ───────────────────────────────────────────────────────
  const handleStatusChange = async (
    id: string,
    newStatus: AppointmentItem["status"],
  ) => {
    setPopoverItem(null);
    const previous = overrides;
    setOverrides({ ...previous, [id]: newStatus });
    try {
      const res = await updateAppointmentStatusAction({
        appointmentId: id,
        newStatus,
        tenantIdParam: tenantId,
      });
      if (!res.success) {
        setOverrides(previous);
        showToast(res.error || "Failed to update.");
        return;
      }
      router.refresh();
    } catch (err: unknown) {
      setOverrides(previous);
      showToast(err instanceof Error ? err.message : "Failed to update.");
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    const target = cancelTarget;
    setCancelTarget(null);
    const previous = overrides;
    setOverrides({ ...previous, [target.id]: "Cancelled" });
    try {
      const res = await updateAppointmentStatusAction({
        appointmentId: target.id,
        newStatus: "Cancelled",
        tenantIdParam: tenantId,
      });
      if (!res.success) {
        setOverrides(previous);
        showToast(res.error || "Failed to cancel.");
        return;
      }
      router.refresh();
    } catch (err: unknown) {
      setOverrides(previous);
      showToast(err instanceof Error ? err.message : "Failed to cancel.");
    }
  };

  // ── calendar grid helpers ─────────────────────────────────────────────────
  /**
   * For "week" view: columns = days (Mon–Sun), rows = hours.
   * Appointment block top offset = (startMins - CAL_START_HOUR*60) / 60 * HOUR_HEIGHT
   * Appointment block height     = durationMins / 60 * HOUR_HEIGHT  (default 60 min)
   */
  const getCalendarTop = (timeStr: string): number => {
    const mins = parseTimeToMinutes(timeStr);
    return Math.max(0, ((mins - CAL_START_HOUR * 60) / 60) * HOUR_HEIGHT);
  };

  // group filtered items by day-of-week index (0–6) for week view
  const itemsByDay = React.useMemo<Map<number, AppointmentItem[]>>(() => {
    const map = new Map<number, AppointmentItem[]>();
    for (let i = 0; i < 7; i++) map.set(i, []);
    for (const item of filtered) {
      if (!item.startsAt) continue;
      const d = new Date(item.startsAt);
      // find which day in this week
      for (let i = 0; i < 7; i++) {
        if (
          d.getFullYear() === weekDates[i].getFullYear() &&
          d.getMonth() === weekDates[i].getMonth() &&
          d.getDate() === weekDates[i].getDate()
        ) {
          map.get(i)?.push(item);
          break;
        }
      }
    }
    return map;
  }, [filtered, weekDates]);

  // group by staff for "resources" sub-view
  const itemsByStaff = React.useMemo<Map<string, AppointmentItem[]>>(() => {
    const map = new Map<string, AppointmentItem[]>();
    for (const s of staffList) map.set(s, []);
    for (const item of filtered) map.get(item.staff)?.push(item);
    return map;
  }, [filtered, staffList]);

  // today date string for highlight
  const today = new Date();

  return (
    <div className="flex min-h-dvh flex-col bg-powder text-ink lg:h-dvh lg:flex-row lg:overflow-hidden">
      <MerchantSidebar
        businessName={businessName}
        userName={userName}
        userEmail={userEmail}
        userRole={userRole}
        basePath={basePath}
      />

      <div className="min-w-0 flex-1 lg:h-dvh lg:overflow-y-auto">
        <PageContent>
          {/* Page Heading */}
          <PageHeading
            title="Appointments"
            description="Manage bookings, approvals, and appointment outcomes in one place."
            actions={canManage && (
              <div className="flex flex-wrap items-center gap-2">
                {tenantId && <QrCheckInButton tenantId={tenantId} />}
                <Button
                  variant="brand"
                  size="form"
                  onClick={() => setIsNewBookingOpen(true)}
                >
                  + New booking
                </Button>
                <Button
                  variant="secondary"
                  size="form"
                  onClick={() => setIsWalkInOpen(true)}
                >
                  + Add walk-in
                </Button>
              </div>
            )}
          />

          {/* KPI Metric Cards */}
          <MetricGrid data-tutorial-target="appointments-kpis">
            <MetricCard
              featured
              label="Today's Appointments"
              value={todayCount}
              caption="All bookings scheduled for today"
              icon="calendar"
              progress={66}
            />
            <MetricCard
              label="Awaiting Approval"
              value={awaitingCount}
              caption="Review requests before the start time"
              icon="verified"
              iconWeight="regular"
              progress={33}
            />
            <MetricCard
              label="Checked-In Customers"
              value={checkedInCount}
              caption="Ready for their appointment"
              icon="users"
              progress={40}
            />
            <MetricCard
              label="Completed Today"
              value={completedTodayCount}
              caption="Services completed today"
              icon="clock"
              progress={75}
            />
          </MetricGrid>

          <AllowanceNotice allowance={allowance} basePath={basePath} canChangePlan={workspaceRoleFromLabel(userRole) === "owner"} />

          {focusedStaffName && <p className="rounded-lg bg-burnt/5 px-4 py-2 text-sm font-semibold text-burnt-dark">Schedule for {focusedStaffName}</p>}
          {/* Main Appointments Surface */}
          <Surface data-tutorial-target="appointments-list" className="overflow-hidden !p-0">
            {/* ── Controls Bar ─────────────────────────────────────────────── */}
            <div className="p-4 sm:p-6 border-b border-hairline flex flex-wrap items-center justify-between gap-4">
              {/* Left: title + count */}
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <Icon name="calendar" className="size-5 text-glyph" />
                  <h2 className="text-base font-semibold leading-6 text-ink">
                    Appointments
                  </h2>
                </div>
                <span className="inline-flex items-center rounded-md bg-mist px-2 py-1 text-xs font-semibold leading-[18px] text-ink">
                  {viewMode === "calendar" ? `${filtered.length} this week` : `${list.data.total.toLocaleString()} appointments`}
                </span>
              </div>

              {/* Right: search + filter + view toggle */}
              <div className="flex flex-wrap items-center gap-2.5">
                <SearchField
                  placeholder="Search customer or service"
                  aria-label="Search appointments"
                  value={searchQuery}
                  maxLength={80}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setPage(1);
                  }}
                />

                {viewMode === "list" && (
                  <SelectField
                    ariaLabel="Filter appointments by date"
                    compact
                    className="w-full sm:w-40"
                    value={when}
                    options={[...whenOptions]}
                    onChange={(value) => {
                      setWhen(value);
                      setPage(1);
                    }}
                  />
                )}

                <SelectField
                  ariaLabel="Filter appointments by status"
                  compact
                  className="w-full sm:w-52"
                  value={filterStatus}
                  options={statusFilterOptions}
                  onChange={(value) => {
                    setFilterStatus(value as AppointmentStatusFilter);
                    setPage(1);
                  }}
                />

                {/* View toggle — ICON buttons */}
                <div
                  className="flex items-center border border-hairline rounded-lg overflow-hidden bg-white p-0.5"
                  role="group"
                  aria-label="View mode"
                >
                  {/* List view icon */}
                  <button
                    type="button"
                    aria-label="List view"
                    aria-pressed={viewMode === "list"}
                    onClick={() => setViewMode("list")}
                    className={`flex size-9 items-center justify-center rounded-md transition-colors ${
                      viewMode === "list"
                        ? "bg-burnt text-on-burnt"
                        : "text-muted hover:text-ink hover:bg-mist"
                    }`}
                  >
                    {/* rows / list icon */}
                    <Icon name="list" className="size-4" />
                  </button>
                  {/* Calendar / grid icon */}
                  <button
                    type="button"
                    aria-label="Calendar view"
                    aria-pressed={viewMode === "calendar"}
                    onClick={() => setViewMode("calendar")}
                    className={`flex size-9 items-center justify-center rounded-md transition-colors ${
                      viewMode === "calendar"
                        ? "bg-burnt text-on-burnt"
                        : "text-muted hover:text-ink hover:bg-mist"
                    }`}
                  >
                    {/* calendar grid icon */}
                    <Icon name="calendar" className="size-4" />
                  </button>
                </div>
              </div>
            </div>

            {shown.error ? (
              <p role="alert" className="mx-4 mt-3 rounded-lg bg-danger-bg p-3 text-sm text-danger-dark sm:mx-6">
                {shown.error}
              </p>
            ) : null}
            {viewMode === "calendar" && calendar.data.partial ? (
              <p role="status" className="mx-4 mt-3 rounded-lg bg-warn-bg p-3 text-sm text-warn-fg sm:mx-6">
                This week has more bookings than the calendar can show. Use the list view to see them all.
              </p>
            ) : null}
            {shown.loading ? (
              <p role="status" className="flex items-center gap-2 px-4 pt-3 text-xs text-muted sm:px-6">
                <Spinner className="size-4 text-burnt" />
                Loading…
              </p>
            ) : null}

            {/* ═══════════════════════════════════════════════════════════════
                CALENDAR VIEW
               ═══════════════════════════════════════════════════════════════ */}
            {viewMode === "calendar" ? (
              <div>
                {/* Calendar sub-toolbar */}
                <div className="px-4 sm:px-6 py-3 border-b border-hairline flex flex-wrap items-center justify-between gap-3">
                  {/* Week/Day navigator */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Previous"
                      onClick={() =>
                        calSubView === "day" ? shiftDay(-1) : shiftWeek(-1)
                      }
                      className="flex size-8 items-center justify-center rounded-full border border-hairline bg-white hover:bg-mist transition-colors text-ink"
                    >
                      <Icon name="chevron-left" className="size-3.5" />
                    </button>

                    <span className="text-sm font-semibold text-ink min-w-[220px] text-center">
                      {calSubView === "day"
                        ? calendarAnchor.toLocaleDateString("en-US", {
                            weekday: "long",
                            month: "long",
                            day: "numeric",
                            year: "numeric",
                          })
                        : weekLabel}
                    </span>

                    <button
                      type="button"
                      aria-label="Next"
                      onClick={() =>
                        calSubView === "day" ? shiftDay(1) : shiftWeek(1)
                      }
                      className="flex size-8 items-center justify-center rounded-full border border-hairline bg-white hover:bg-mist transition-colors text-ink"
                    >
                      <Icon name="chevron-right" className="size-3.5" />
                    </button>

                    <span className="hidden sm:block text-xs text-muted pl-1">
                      Asia/Manila (UTC+8)
                    </span>
                  </div>

                  {/* Status legend */}
                  <div className="hidden md:flex items-center gap-3 text-xs text-muted">
                    {[
                      {
                        label: "Confirmed",
                        bg: "bg-wash",
                        border: "border-success",
                      },
                      {
                        label: "Checked in",
                        bg: "bg-info-bg",
                        border: "border-info",
                      },
                      {
                        label: "Pending approval",
                        bg: "bg-warn-bg",
                        border: "border-warn-fg",
                      },
                    ].map(({ label, bg, border }) => (
                      <span key={label} className="flex items-center gap-1.5">
                        <span
                          className={`inline-block w-3 h-3 rounded-sm border ${bg} ${border}`}
                        />
                        {label}
                      </span>
                    ))}
                    <span className="text-muted">
                      · 30-minute grid · Hours 08:00–20:00 · Scroll for later
                      appointments
                    </span>
                  </div>

                  {/* Day / Week / Resources sub-view toggle */}
                  <div className="flex items-center gap-1 rounded-lg border border-hairline bg-mist p-0.5">
                    {(["day", "week", "resources"] as const).map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setCalSubView(v)}
                        className={`px-3 py-1.5 rounded-md text-xs font-semibold capitalize transition-colors ${
                          calSubView === v
                            ? "bg-white text-burnt shadow-sm"
                            : "text-muted hover:text-ink"
                        }`}
                      >
                        {v === "resources"
                          ? "Resources"
                          : v.charAt(0).toUpperCase() + v.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>

                {/* ── WEEK VIEW grid ─────────────────────────────────────── */}
                {calSubView === "week" && (
                  <div className="overflow-x-auto">
                    {/* Staff header row */}
                    <div className="flex" style={{ minWidth: "720px" }}>
                      {/* GMT label cell */}
                      <div className="w-16 shrink-0 border-b border-hairline bg-white" />
                      {weekDates.map((date, di) => {
                        const isToday =
                          date.getDate() === today.getDate() &&
                          date.getMonth() === today.getMonth() &&
                          date.getFullYear() === today.getFullYear();
                        return (
                          <div
                            key={di}
                            className={`flex-1 border-b border-l border-hairline px-2 py-2 text-center ${isToday ? "bg-burnt/5" : "bg-white"}`}
                          >
                            <p
                              className={`text-xs font-semibold uppercase tracking-wide ${isToday ? "text-burnt" : "text-subtle"}`}
                            >
                              {date.toLocaleDateString("en-US", {
                                weekday: "short",
                              })}
                            </p>
                            <p
                              className={`text-lg font-bold leading-tight ${isToday ? "text-burnt" : "text-ink"}`}
                            >
                              {date.getDate()}
                            </p>
                          </div>
                        );
                      })}
                    </div>

                    {/* Scrollable time grid */}
                    <div
                      className="overflow-y-auto"
                      style={{ maxHeight: `${HOUR_HEIGHT * 8}px` }}
                    >
                      <div
                        className="relative flex"
                        style={{ minWidth: "720px" }}
                      >
                        {/* Time labels column */}
                        <div className="w-16 shrink-0 bg-white">
                          {HOURS.map((h) => (
                            <div
                              key={h}
                              className="border-b border-hairline flex items-start justify-end pr-2 pt-1"
                              style={{ height: `${HOUR_HEIGHT}px` }}
                            >
                              <span className="text-xs text-subtle font-medium">
                                {h === 12
                                  ? "12:00"
                                  : h < 12
                                    ? `${String(h).padStart(2, "0")}:00`
                                    : `${String(h).padStart(2, "0")}:00`}
                              </span>
                            </div>
                          ))}
                        </div>

                        {/* Day columns */}
                        {weekDates.map((date, di) => {
                          const isToday =
                            date.getDate() === today.getDate() &&
                            date.getMonth() === today.getMonth() &&
                            date.getFullYear() === today.getFullYear();
                          const dayItems = itemsByDay.get(di) ?? [];
                          return (
                            <div
                              key={di}
                              className={`relative flex-1 border-l border-hairline ${isToday ? "bg-burnt/[0.03]" : "bg-white"}`}
                              style={{
                                height: `${HOUR_HEIGHT * HOURS.length}px`,
                              }}
                            >
                              {/* Hour grid lines */}
                              {HOURS.map((h) => (
                                <div
                                  key={h}
                                  className="absolute w-full border-b border-hairline"
                                  style={{
                                    top: `${(h - CAL_START_HOUR) * HOUR_HEIGHT}px`,
                                    height: `${HOUR_HEIGHT}px`,
                                  }}
                                >
                                  {/* half-hour tick */}
                                  <div
                                    className="absolute w-full border-b border-dashed border-hairline"
                                    style={{ top: `${HOUR_HEIGHT / 2}px` }}
                                  />
                                </div>
                              ))}

                              {/* Appointment blocks */}
                              {dayItems.map((item) => {
                                const top = getCalendarTop(item.time);
                                const height = Math.max(
                                  HOUR_HEIGHT,
                                  HOUR_HEIGHT,
                                ); // 1-hour default
                                const colors = statusColors(item.status);
                                return (
                                  <button
                                    key={item.id}
                                    type="button"
                                    onClick={() =>
                                      setPopoverItem(
                                        popoverItem?.id === item.id
                                          ? null
                                          : item,
                                      )
                                    }
                                    className={`absolute left-1 right-1 rounded-md border-l-[3px] px-2 py-1 text-left overflow-hidden shadow-sm hover:brightness-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${colors.bg} ${colors.border} ${item.staffScheduleMatch ? "ring-1 ring-burnt" : ""}`}
                                    style={{
                                      top: `${top}px`,
                                      height: `${height - 4}px`,
                                      zIndex: 10,
                                    }}
                                  >
                                    <p
                                      className={`text-xs font-bold leading-tight truncate ${colors.text}`}
                                    >
                                      {item.customer}
                                    </p>
                                    <p
                                      className={`text-xs leading-tight truncate ${colors.text} opacity-80`}
                                    >
                                      {formatTime24(item.time)} · {item.service}
                                    </p>
                                    <p
                                      className={`text-xs leading-tight truncate ${colors.text} opacity-70`}
                                    >
                                      {item.staff}
                                    </p>
                                  </button>
                                );
                              })}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* ── DAY VIEW — single-column timeline ────────────────────── */}
                {calSubView === "day" &&
                  (() => {
                    // All appointments for the selected day, sorted by start time
                    const dayItems = filtered
                      .filter((item) => {
                        if (!item.startsAt) {
                          // fall back: treat items without startsAt as today
                          const anchor = calendarAnchor;
                          const t = new Date();
                          return (
                            t.getFullYear() === anchor.getFullYear() &&
                            t.getMonth() === anchor.getMonth() &&
                            t.getDate() === anchor.getDate()
                          );
                        }
                        const d = new Date(item.startsAt);
                        return (
                          d.getFullYear() === calendarAnchor.getFullYear() &&
                          d.getMonth() === calendarAnchor.getMonth() &&
                          d.getDate() === calendarAnchor.getDate()
                        );
                      })
                      .slice()
                      .sort(
                        (a, b) =>
                          parseTimeToMinutes(a.time) -
                          parseTimeToMinutes(b.time),
                      );

                    // detect overlapping blocks so we can tile them side-by-side
                    // assign each item a column index within its overlap group
                    type ItemWithCol = AppointmentItem & {
                      _col: number;
                      _cols: number;
                    };
                    const placed: ItemWithCol[] = [];
                    for (const item of dayItems) {
                      const startMin = parseTimeToMinutes(item.time);
                      const endMin = startMin + 60; // assume 60-min default
                      // find overlapping already-placed items
                      const overlapping = placed.filter((p) => {
                        const ps = parseTimeToMinutes(p.time);
                        const pe = ps + 60;
                        return startMin < pe && endMin > ps;
                      });
                      // find first free column
                      const usedCols = new Set(overlapping.map((p) => p._col));
                      let col = 0;
                      while (usedCols.has(col)) col++;
                      const totalCols = Math.max(
                        col + 1,
                        ...overlapping.map((p) => p._cols),
                      );
                      // update all overlapping items to same totalCols
                      for (const p of overlapping) p._cols = totalCols;
                      placed.push({ ...item, _col: col, _cols: totalCols });
                    }

                    return (
                      <div
                        className="overflow-y-auto"
                        style={{ maxHeight: `${HOUR_HEIGHT * 9}px` }}
                      >
                        <div
                          className="relative flex"
                          style={{ minWidth: "480px" }}
                        >
                          {/* Time-label column */}
                          <div className="w-16 shrink-0 bg-white select-none">
                            {HOURS.map((h) => (
                              <div
                                key={h}
                                className="relative border-b border-hairline flex items-start justify-end pr-3 pt-1"
                                style={{ height: `${HOUR_HEIGHT}px` }}
                              >
                                <span className="text-xs font-medium text-subtle -translate-y-2.5">
                                  {h === 12
                                    ? "12:00 PM"
                                    : h < 12
                                      ? `${String(h).padStart(2, "0")}:00 AM`
                                      : `${String(h - 12).padStart(2, "0")}:00 PM`}
                                </span>
                              </div>
                            ))}
                          </div>

                          {/* Main timeline column */}
                          <div
                            className="relative flex-1 bg-white"
                            style={{
                              height: `${HOUR_HEIGHT * HOURS.length}px`,
                            }}
                          >
                            {/* Hour + half-hour grid lines */}
                            {HOURS.map((h) => (
                              <React.Fragment key={h}>
                                <div
                                  className="absolute left-0 right-0 border-t border-hairline"
                                  style={{
                                    top: `${(h - CAL_START_HOUR) * HOUR_HEIGHT}px`,
                                  }}
                                />
                                <div
                                  className="absolute left-0 right-0 border-t border-dashed border-hairline"
                                  style={{
                                    top: `${(h - CAL_START_HOUR) * HOUR_HEIGHT + HOUR_HEIGHT / 2}px`,
                                  }}
                                />
                              </React.Fragment>
                            ))}

                            {/* Current-time indicator */}
                            {(() => {
                              const now = new Date();
                              const nowMins =
                                now.getHours() * 60 + now.getMinutes();
                              const isAnchorToday =
                                calendarAnchor.getDate() === now.getDate() &&
                                calendarAnchor.getMonth() === now.getMonth() &&
                                calendarAnchor.getFullYear() ===
                                  now.getFullYear();
                              if (!isAnchorToday) return null;
                              const top =
                                ((nowMins - CAL_START_HOUR * 60) / 60) *
                                HOUR_HEIGHT;
                              if (top < 0) return null;
                              return (
                                <div
                                  className="absolute left-0 right-0 z-20 flex items-center pointer-events-none"
                                  style={{ top: `${top}px` }}
                                >
                                  <span className="w-2.5 h-2.5 rounded-full bg-burnt shrink-0 -ml-1.5" />
                                  <div className="flex-1 h-px bg-burnt" />
                                </div>
                              );
                            })()}

                            {/* Appointment blocks */}
                            {placed.map((item) => {
                              const top = getCalendarTop(item.time);
                              const height = Math.max(
                                HOUR_HEIGHT * 0.9,
                                HOUR_HEIGHT,
                              ); // 1-hr default
                              const colors = statusColors(item.status);
                              const colW = 100 / item._cols;
                              const left = colW * item._col;
                              return (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() =>
                                    setPopoverItem(
                                      popoverItem?.id === item.id ? null : item,
                                    )
                                  }
                                  className={`absolute rounded-lg border-l-[3px] px-3 py-1.5 text-left overflow-hidden shadow-sm hover:brightness-95 active:scale-[0.99] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${colors.bg} ${colors.border} ${item.staffScheduleMatch ? "ring-1 ring-burnt" : ""}`}
                                  style={{
                                    top: `${top + 2}px`,
                                    height: `${height - 6}px`,
                                    left: `calc(${left}% + 4px)`,
                                    width: `calc(${colW}% - 8px)`,
                                    zIndex: 10,
                                  }}
                                >
                                  <p
                                    className={`text-xs font-bold leading-tight truncate ${colors.text}`}
                                  >
                                    {item.customer}
                                  </p>
                                  <p
                                    className={`text-xs leading-snug truncate ${colors.text} opacity-80`}
                                  >
                                    {formatTime24(item.time)} · {item.service}
                                  </p>
                                  <p
                                    className={`text-xs leading-snug truncate ${colors.text} opacity-70`}
                                  >
                                    {item.staff}
                                  </p>
                                  {height >= HOUR_HEIGHT && (
                                    <span
                                      className={`mt-1 inline-flex items-center rounded-full border px-2 py-px text-xs font-semibold ${colors.pill}`}
                                    >
                                      {statusText(item.status)}
                                    </span>
                                  )}
                                </button>
                              );
                            })}

                            {/* Empty state */}
                            {dayItems.length === 0 && (
                              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 pointer-events-none">
                                <EmptyState compact title="Nothing Booked" description="No appointments scheduled for this day." />
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                {/* ── RESOURCES VIEW ───────────────────────────────────────── */}
                {calSubView === "resources" && (
                  <div className="overflow-x-auto">
                    {/* Staff header */}
                    <div
                      className="flex border-b border-hairline"
                      style={{ minWidth: `${staffList.length * 160 + 64}px` }}
                    >
                      <div className="w-16 shrink-0 bg-white px-2 py-2 text-xs text-subtle font-semibold">
                        GMT+8
                      </div>
                      {staffList.map((s) => (
                        <div
                          key={s}
                          className="flex-1 border-l border-hairline bg-white px-3 py-2 text-center"
                          style={{ minWidth: "160px" }}
                        >
                          <p className="text-xs font-semibold text-ink truncate">
                            {s}
                          </p>
                          <p className="text-xs text-muted">
                            09:00 – 17:00
                          </p>
                        </div>
                      ))}
                    </div>

                    <div
                      className="overflow-y-auto"
                      style={{ maxHeight: `${HOUR_HEIGHT * 8}px` }}
                    >
                      <div
                        className="relative flex"
                        style={{ minWidth: `${staffList.length * 160 + 64}px` }}
                      >
                        {/* Time labels */}
                        <div className="w-16 shrink-0 bg-white">
                          {HOURS.map((h) => (
                            <div
                              key={h}
                              className="border-b border-hairline flex items-start justify-end pr-2 pt-1"
                              style={{ height: `${HOUR_HEIGHT}px` }}
                            >
                              <span className="text-xs text-subtle font-medium">
                                {String(h).padStart(2, "0")}:00
                              </span>
                            </div>
                          ))}
                        </div>
                        {/* Each staff column across all loaded items */}
                        {staffList.map((staffName) => {
                          const staffItems = itemsByStaff.get(staffName) ?? [];
                          const colors0 = {
                            bg: "bg-mist",
                            border: "border-line",
                            text: "text-subtle",
                            pill: "bg-mist text-subtle border-line",
                          };
                          return (
                            <div
                              key={staffName}
                              className="relative flex-1 border-l border-hairline bg-white"
                              style={{
                                height: `${HOUR_HEIGHT * HOURS.length}px`,
                                minWidth: "160px",
                              }}
                            >
                              {HOURS.map((h) => (
                                <div
                                  key={h}
                                  className="absolute w-full border-b border-hairline"
                                  style={{
                                    top: `${(h - CAL_START_HOUR) * HOUR_HEIGHT}px`,
                                    height: `${HOUR_HEIGHT}px`,
                                  }}
                                >
                                  <div
                                    className="absolute w-full border-b border-dashed border-hairline"
                                    style={{ top: `${HOUR_HEIGHT / 2}px` }}
                                  />
                                </div>
                              ))}
                              {staffItems.map((item) => {
                                const top = getCalendarTop(item.time);
                                const height = HOUR_HEIGHT;
                                const colors = statusColors(item.status);
                                return (
                                  <button
                                    key={item.id}
                                    type="button"
                                    onClick={() =>
                                      setPopoverItem(
                                        popoverItem?.id === item.id
                                          ? null
                                          : item,
                                      )
                                    }
                                    className={`absolute left-1 right-1 rounded-md border-l-[3px] px-2 py-1 text-left overflow-hidden shadow-sm hover:brightness-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${colors.bg} ${colors.border} ${item.staffScheduleMatch ? "ring-1 ring-burnt" : ""}`}
                                    style={{
                                      top: `${top}px`,
                                      height: `${height - 4}px`,
                                      zIndex: 10,
                                    }}
                                  >
                                    <p
                                      className={`text-xs font-bold leading-tight truncate ${colors.text}`}
                                    >
                                      {item.customer}
                                    </p>
                                    <p
                                      className={`text-xs leading-tight truncate ${colors.text} opacity-80`}
                                    >
                                      {formatTime24(item.time)} · {item.service}
                                    </p>
                                    <span
                                      className={`mt-0.5 inline-flex items-center rounded-full border px-1.5 py-px text-xs font-semibold ${colors.pill}`}
                                    >
                                      {statusText(item.status)}
                                    </span>
                                  </button>
                                );
                              })}
                              {staffItems.length === 0 && (
                                <div className="absolute inset-0 flex items-center justify-center">
                                  <span className="text-xs text-subtle">
                                    No bookings
                                  </span>
                                </div>
                              )}
                            </div>
                          );
                          void colors0;
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* Empty state for calendar */}
                {filtered.length === 0 && (
                  <EmptyState
                    compact
                    title={
                      searchQuery || filterStatus !== "All"
                        ? "No Appointments Match Your Search"
                        : "No Appointments Scheduled"
                    }
                    description="Try adjusting your filter or navigate to another week."
                  />
                )}
              </div>
            ) : (
              /* ══════════════════════════════════════════════════════════════
                 LIST / TABLE VIEW
                ══════════════════════════════════════════════════════════════ */
              <>
                {/* Mobile cards */}
                <div className="md:hidden divide-y divide-hairline">
                  {filtered.length === 0 ? (
                    <EmptyState
                      compact
                      title={
                        searchQuery || filterStatus !== "All"
                          ? "No Appointments Match Your Search"
                          : "No Appointments Scheduled"
                      }
                      description="Try a different name, service, staff member, or status."
                    />
                  ) : (
                    filtered.map((row) => {
                      const isExpanded = expandedAppointmentId === row.id;
                      return (
                        <div key={row.id} className="px-5 py-4">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedAppointmentId(
                                isExpanded ? null : row.id,
                              )
                            }
                            className="w-full text-left"
                            aria-expanded={isExpanded}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="truncate text-base font-semibold text-ink">
                                  {row.customer}
                                </p>
                                <p className="mt-1 text-sm text-muted">
                                  {row.date} · {row.time} · {row.service}
                                </p>
                              </div>
                              <AppointmentStatusPill status={row.status} />
                            </div>
                          </button>
                          {isExpanded && (
                            <div className="mt-4 space-y-3 rounded-lg bg-powder p-4 text-sm text-muted">
                              <div className="grid grid-cols-2 gap-3">
                                <span>
                                  Staff
                                  <strong className="mt-1 block text-ink">
                                    {row.staff}
                                  </strong>
                                </span>
                                <span>
                                  Source
                                  <strong className="mt-1 block text-ink">
                                    {row.source}
                                  </strong>
                                </span>
                              </div>
                              {canManage && (
                                <Button size="xs" variant="outline" aria-haspopup="dialog"
                                  onClick={() => setSelectedAppointmentId(row.id)}>Appointment details</Button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Desktop table */}
                <div className="hidden overflow-x-auto md:block">
                  <StackTable className="w-full text-left text-sm">
                    <thead className="bg-mist border-b border-hairline text-subtle font-semibold">
                      <tr>
                        {[
                          "Date & time",
                          "Customer",
                          "Service",
                          "Staff",
                          "Source",
                          "Status",
                        ].map((h) => (
                          <th
                            key={h}
                            className={`py-3 pl-5 text-xs leading-4 uppercase tracking-wide ${h === "Status" && canManage ? "w-32 pr-2" : "pr-5"}`}
                          >
                            {h}
                          </th>
                        ))}
                        {canManage && (
                          <th className="w-[12%] px-2 py-3 text-center text-xs leading-4 uppercase tracking-wide">
                            Action
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-hairline">
                      {filtered.length === 0 ? (
                        <tr>
                          <td colSpan={canManage ? 7 : 6} className="px-5 py-2">
                            <EmptyState
                              compact
                              title={
                                searchQuery || filterStatus !== "All"
                                  ? "No Appointments Match Your Search"
                                  : "No Appointments Scheduled"
                              }
                              description="Try a different name, service, staff member, or status."
                            />
                          </td>
                        </tr>
                      ) : (
                        filtered.map((row) => (
                          <tr
                            key={row.id}
                            className={row.staffScheduleMatch ? "bg-burnt/5 hover:bg-burnt/10 transition-colors" : "hover:bg-mist transition-colors"}
                          >
                            <td className="px-5 py-3.5 font-medium text-body">
                              <span className="block whitespace-nowrap">{row.date}</span>
                              <span className="block text-muted">{row.time}</span>
                            </td>
                            <td className="px-5 py-3.5 font-semibold text-ink">
                              {row.customer}
                            </td>
                            <td className="px-5 py-3.5 text-muted">
                              {row.service}
                            </td>
                            <td className="px-5 py-3.5 text-muted">
                              {row.staff}
                            </td>
                            <td className="px-5 py-3.5">
                              <span
                                className={
                                  row.source === "Walk-In"
                                    ? "text-burnt font-medium"
                                    : "text-muted"
                                }
                              >
                                {row.source}
                              </span>
                            </td>
                            <td className="whitespace-nowrap py-3.5 pl-5 pr-2">
                              <AppointmentStatusPill status={row.status} />
                            </td>
                            {canManage && (
                              <td className="px-2 py-3.5 align-middle">
                                <button type="button" aria-haspopup="dialog"
                                  aria-label={`Appointment details for ${row.customer}`}
                                  onClick={() => setSelectedAppointmentId(row.id)}
                                  className="mx-auto flex h-9 w-10 items-center justify-center rounded-lg text-glyph transition-colors hover:bg-mist focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
                                  <Icon name="more" weight="fill" className="size-5" />
                                </button>
                              </td>
                            )}
                          </tr>
                        ))
                      )}
                    </tbody>
                  </StackTable>
                </div>

                <div className="p-4 sm:p-6 border-t border-hairline flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
                  <span>
                    Showing {filtered.length} of {list.data.total.toLocaleString()} appointments ·
                    All times in Asia/Manila (UTC+8)
                  </span>
                  <Pager page={list.data.page} pages={list.data.pages} disabled={list.loading} onPage={setPage} />
                </div>
              </>
            )}
          </Surface>
        </PageContent>
      </div>

      {/* ── Appointment detail popover (from calendar click) ───────────────── */}
      {canManage && tenantId && detailAppointmentId && (
        <AppointmentDetailsModal
          key={detailAppointmentId}
          tenantId={tenantId}
          appointmentId={detailAppointmentId}
          rules={bookingRules}
          onClose={() => {
            setSelectedAppointmentId(null);
            if (linkedId) bookingLink.close();
          }}
          onUpdated={() => router.refresh()}
        />
      )}

      {popoverItem && (
        <Modal open onClose={() => setPopoverItem(null)} closeOnBackdrop unstyled className="w-[calc(100%-1rem)] max-w-sm rounded-[10px] bg-white border border-line shadow-2xl p-5 space-y-4 overflow-visible text-ink backdrop:bg-black/30">
            {/* header */}
            <div className="flex items-start justify-between">
              <div>
                <p className="font-semibold text-ink">{popoverItem.customer}</p>
                <p className="text-sm text-muted mt-0.5">
                  {popoverItem.service}
                </p>
              </div>
              <AppointmentStatusPill status={popoverItem.status} />
            </div>
            {/* details */}
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
              <div>
                <span className="text-subtle block">Time</span>
                <span className="font-medium text-ink">{popoverItem.date} · {popoverItem.time}</span>
              </div>
              <div>
                <span className="text-subtle block">Staff</span>
                <span className="font-medium text-ink">
                  {popoverItem.staff}
                </span>
              </div>
              <div>
                <span className="text-subtle block">Source</span>
                <span
                  className={`font-medium ${popoverItem.source === "Walk-In" ? "text-burnt" : "text-ink"}`}
                >
                  {popoverItem.source}
                </span>
              </div>
            </div>
            {/* actions */}
            <div className="flex flex-wrap gap-2 pt-1 border-t border-hairline">
              {canManage && <>{popoverItem.status !== "Confirmed" && (
                <Button
                  size="xs"
                  variant="brand"
                  onClick={() =>
                    handleStatusChange(popoverItem.id, "Confirmed")
                  }
                >
                  Confirm
                </Button>
              )}
              {popoverItem.status !== "Check In" && (
                <Button
                  size="xs"
                  variant="secondary"
                  onClick={() => handleStatusChange(popoverItem.id, "Check In")}
                >
                  Check In
                </Button>
              )}
              <Button
                size="xs"
                variant="danger"
                onClick={() => {
                  setCancelTarget(popoverItem);
                  setPopoverItem(null);
                }}
              >
                Cancel
              </Button></>}
              <Button
                size="xs"
                variant="secondary"
                onClick={() => setPopoverItem(null)}
                className="ml-auto"
              >
                Close
              </Button>
            </div>
          </Modal>
      )}

      {/* Toast */}
      {toastMessage && (
        <div role="alert" className="fixed bottom-6 right-6 z-50 bg-ink text-white px-4 py-2.5 rounded-[10px] shadow-xl text-xs font-medium">
          {toastMessage}
        </div>
      )}

      {/* Cancel Confirmation Modal */}
      {cancelTarget && (
        <Modal open onClose={() => setCancelTarget(null)} unstyled className="w-[calc(100%-1rem)] max-w-sm rounded-[10px] bg-white p-6 shadow-2xl border border-line overflow-visible text-ink">
            <WarningDialogIcon className="mx-auto mb-4 size-14" />
            <h3 className="font-display text-[22px] leading-tight text-ink">
              Cancel Appointment?
            </h3>
            <p className="mt-2 text-sm text-muted leading-relaxed">
              Are you sure you want to cancel the appointment for{" "}
              <span className="font-semibold text-ink">
                {cancelTarget.customer}
              </span>{" "}
              ({cancelTarget.service}) at {cancelTarget.time}?
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <Button
                variant="secondary"
                size="xs"
                onClick={() => setCancelTarget(null)}
              >
                Keep
              </Button>
              <Button
                variant="danger"
                size="xs"
                onClick={handleConfirmCancel}
              >
                Confirm cancel
              </Button>
            </div>
          </Modal>
      )}

      {/* New Appointment Modal (QA #4) */}
      <NewAppointmentModal
        isOpen={isNewBookingOpen}
        tenantId={tenantId}
        services={services}
        packages={packages}
        addons={addons}
        staff={staff}
        resources={resources}
        rules={bookingRules}
        onClose={() => setIsNewBookingOpen(false)}
        onCreated={() => router.refresh()}
      />
      <WalkInModal
        isOpen={isWalkInOpen}
        tenantId={tenantId}
        services={services}
        packages={packages}
        addons={addons}
        staff={walkInStaff}
        rules={bookingRules}
        onClose={() => setIsWalkInOpen(false)}
        onCreated={() => router.refresh()}
      />
    </div>
  );
}
