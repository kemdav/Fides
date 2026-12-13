"use client";

import { useEffect, useRef, useState } from "react";
import type { JSX, KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/admin/icon";
import { PageHeading, Surface } from "@/components/admin/primitives";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchField } from "@/components/ui/search-field";
import { SelectField } from "@/components/ui/select-field";
import { ToastRegion } from "@/components/ui/toast-region";
import type { ToastMessage } from "@/components/ui/toast-region";
import type {
  CustomerAppointmentDto,
  CustomerAppointmentReviewDto,
  CustomerAppointmentRulesDto,
  CustomerAppointmentStatusLabel,
} from "@/features/customer-appointments/mappers";
import { getManilaDateKey } from "@/lib/date-utils";
import { cn } from "@/lib/utils";
import { useTenant } from "@/providers/tenant-provider";
import { CustomerBookAppointmentButton } from "../customer-book-appointment-button";
import { CustomerReviewSuccessDialog } from "../customer-review-success-dialog";
import { CustomerAppointmentCalendar } from "./customer-appointment-calendar";
import { CustomerAppointmentRow } from "./customer-appointment-row";
import {
  appointmentGroups,
  dateFromKey,
  longDayFormat,
  manilaTimeLabel,
  shiftDay,
} from "./customer-appointments-format";
import type { AppointmentGroup } from "./customer-appointments-format";
import { CustomerDialogs } from "./customer-dialogs";
import type { CustomerDialog } from "./customer-dialogs";

const dateOptions = [
  { value: "all", label: "Any date" },
  { value: "today", label: "Today" },
  { value: "month", label: "This month" },
  { value: "next", label: "Next 30 days" },
  { value: "previous", label: "Last 30 days" },
] as const;
type DateFilter = (typeof dateOptions)[number]["value"];
const emptyTitles: Record<AppointmentGroup["id"], string> = {
  upcoming: "No upcoming appointments",
  past: "No past appointments",
  closed: "No cancelled or declined appointments",
};

function dateMatches(day: string, today: string, filter: DateFilter): boolean {
  switch (filter) {
    case "all":
      return true;
    case "today":
      return day === today;
    case "month":
      return day.slice(0, 7) === today.slice(0, 7);
    case "next":
      return day >= today && day <= shiftDay(today, 29);
    case "previous":
      return day <= today && day >= shiftDay(today, -29);
  }
}

export function CustomerAppointmentsView({
  tenantId,
  today,
  initialBookings,
  rules,
  initialError,
  focusBookingId,
}: {
  tenantId: string;
  today: string;
  initialBookings: readonly CustomerAppointmentDto[];
  rules: CustomerAppointmentRulesDto;
  initialError: boolean;
  /** a booking a notification pointed at: its tab opens, narrowed to that booking */
  focusBookingId?: string;
}): JSX.Element {
  const router = useRouter();
  const { businessName, slug } = useTenant();
  const [overrides, setOverrides] = useState<{
    base: readonly CustomerAppointmentDto[];
    byId: Record<string, CustomerAppointmentDto>;
  }>({ base: initialBookings, byId: {} });
  const focused = focusBookingId ? initialBookings.find((item) => item.id === focusBookingId) : undefined;
  const [group, setGroup] = useState<AppointmentGroup>(
    () => appointmentGroups.find((item) => focused && (item.statuses as readonly string[]).includes(focused.status)) ?? appointmentGroups[0]
  );
  const [view, setView] = useState<"List" | "Calendar">("List");
  const [status, setStatus] = useState<CustomerAppointmentStatusLabel | "all">(
    "all"
  );
  const [date, setDate] = useState<DateFilter>("all");
  const [query, setQuery] = useState(() => focused?.reference ?? "");
  const [day, setDay] = useState<string | null>(null);
  const [clearedError, setClearedError] = useState(false);
  const [dialog, setDialog] = useState<CustomerDialog | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [reviewSubmitted, setReviewSubmitted] = useState(false);
  const tabsRef = useRef<HTMLDivElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  const activeOverrides =
    overrides.base === initialBookings ? overrides.byId : {};
  const bookings = initialBookings.map(
    (item) => activeOverrides[item.id] ?? item
  );
  const loadFailed = initialError && !clearedError;

  const terms = query.trim().toLowerCase();
  const statuses: readonly CustomerAppointmentStatusLabel[] = group.statuses;
  const filtered = bookings
    .filter((booking) => {
      if (!statuses.includes(booking.status)) return false;
      if (status !== "all" && booking.status !== status) return false;
      if (!dateMatches(getManilaDateKey(booking.startsAt), today, date)) {
        return false;
      }
      if (!terms) return true;
      const matchesTitle = booking.title.toLowerCase().includes(terms);
      const matchesRef = booking.reference.toLowerCase().includes(terms);
      const matchesLine = booking.lineItems.some((item) =>
        item.name.toLowerCase().includes(terms)
      );
      return matchesTitle || matchesRef || matchesLine;
    })
    .sort((a, b) =>
      group.id === "upcoming"
        ? a.startsAt.localeCompare(b.startsAt)
        : b.startsAt.localeCompare(a.startsAt)
    );

  const firstMatch = filtered[0];
  const selectedDay =
    day ?? (firstMatch ? getManilaDateKey(firstMatch.startsAt) : today);
  const visible =
    view === "List"
      ? filtered
      : filtered.filter(
          ({ startsAt }) => getManilaDateKey(startsAt) === selectedDay
        );
  const filtersActive = Boolean(terms || status !== "all" || date !== "all");

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function notify(title: string, description?: string): void {
    setToast({ id: crypto.randomUUID(), type: "success", title, description });
  }

  function selectGroup(next: AppointmentGroup): void {
    setGroup(next);
    setStatus("all");
    setDay(null);
  }

  function handleTabKey(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number
  ): void {
    const count = appointmentGroups.length;
    const destinations: Record<string, number> = {
      ArrowLeft: (index + count - 1) % count,
      ArrowRight: (index + 1) % count,
      Home: 0,
      End: count - 1,
    };
    const next = appointmentGroups[destinations[event.key] ?? -1];
    if (!next) return;
    event.preventDefault();
    selectGroup(next);
    tabsRef.current
      ?.querySelector<HTMLButtonElement>(`#appointment-tab-${next.id}`)
      ?.focus();
  }

  function clearFilters(): void {
    setQuery("");
    setStatus("all");
    setDate("all");
    setDay(null);
  }

  function showBookingIn(
    target: AppointmentGroup,
    startsAt: string,
    message: string,
    description?: string
  ): void {
    setGroup(target);
    clearFilters();
    setDay(getManilaDateKey(startsAt));
    setClearedError(true);
    setDialog(null);
    notify(message, description);
    window.requestAnimationFrame(() =>
      resultsRef.current?.focus({ preventScroll: true })
    );
  }

  function applyBookingPatch(
    appointmentId: string,
    patchFn: (item: CustomerAppointmentDto) => CustomerAppointmentDto
  ): void {
    const existing = bookings.find((item) => item.id === appointmentId);
    if (!existing) return;
    const updated = patchFn(existing);
    setOverrides((current) => ({
      base: initialBookings,
      byId: {
        ...(current.base === initialBookings ? current.byId : {}),
        [appointmentId]: updated,
      },
    }));
  }

  function handleRescheduled(updated: {
    appointmentId: string;
    startsAt: string;
    endsAt: string;
    status: "confirmed" | "pending_approval";
  }): void {
    const at = new Date().toISOString();
    const nextLabel: CustomerAppointmentStatusLabel =
      updated.status === "pending_approval" ? "Pending approval" : "Confirmed";
    const message =
      updated.status === "pending_approval"
        ? "Reschedule requested · Pending approval"
        : "Appointment rescheduled";

    applyBookingPatch(updated.appointmentId, (item) => ({
      ...item,
      startsAt: updated.startsAt,
      endsAt: updated.endsAt,
      dbStatus: updated.status,
      status: nextLabel,
      updates: [
        ...item.updates,
        {
          id: `rescheduled-${at}`,
          at,
          fromStatus: item.dbStatus,
          toStatus: updated.status,
          message,
        },
      ],
    }));
    showBookingIn(appointmentGroups[0], updated.startsAt, message);
    router.refresh();
  }

  function handleCancelled(
    appointmentId: string,
    reason: string | null
  ): void {
    const at = new Date().toISOString();
    const target = bookings.find((item) => item.id === appointmentId);
    const message =
      target?.status === "Pending approval"
        ? "Appointment request cancelled"
        : "Appointment cancelled";

    applyBookingPatch(appointmentId, (item) => ({
      ...item,
      dbStatus: "cancelled",
      status: "Cancelled",
      cancellationReason: reason,
      cancelledAt: at,
      remainingCents: 0,
      updates: [
        ...item.updates,
        {
          id: `cancelled-${at}`,
          at,
          fromStatus: item.dbStatus,
          toStatus: "cancelled",
          message,
        },
      ],
    }));
    showBookingIn(
      appointmentGroups[2],
      target?.startsAt ?? at,
      message
    );
    router.refresh();
  }

  function handleReviewed(review: CustomerAppointmentReviewDto): void {
    applyBookingPatch(review.appointmentId, (item) => ({
      ...item,
      review,
    }));
    setDialog(null);
    setReviewSubmitted(true);
    router.refresh();
  }

  return (
    <>
      <div className="flex min-w-0 flex-col gap-5">
        <PageHeading title="My Bookings" description="Manage your bookings, check-in passes, and receipts."
          actions={<CustomerBookAppointmentButton />} />

        <Surface className="min-w-0 border border-hairline p-0!">
          <div data-tour="booking-list" className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 pt-2 sm:px-5">
            <div
              ref={tabsRef}
              role="tablist"
              aria-label="Appointment status groups"
              className="flex min-w-0 flex-wrap gap-x-1 sm:gap-x-4"
            >
              {appointmentGroups.map((tab, index) => {
                const active = group.id === tab.id;
                const count = bookings.filter((booking) =>
                  tab.statuses.some((itemStatus) => itemStatus === booking.status)
                ).length;

                return (
                  <button
                    key={tab.id}
                    id={`appointment-tab-${tab.id}`}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-controls="customer-appointment-results"
                    tabIndex={active ? 0 : -1}
                    onClick={() => selectGroup(tab)}
                    onKeyDown={(event) => handleTabKey(event, index)}
                    className={cn(
                      "inline-flex min-h-11 items-center gap-1.5 rounded-t-md border-b-2 px-2 py-2 text-xs font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus sm:text-sm",
                      active
                        ? "border-burnt text-burnt"
                        : "border-transparent text-muted hover:bg-mist hover:text-ink"
                    )}
                  >
                    {tab.label}
                    <span
                      className={cn(
                        "min-w-5 rounded-full px-1.5 py-0.5 text-center text-xs leading-4 tabular-nums",
                        active
                          ? "bg-brand-tint text-burnt"
                          : "bg-mist text-muted"
                      )}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
            <div
              role="group"
              aria-label="Appointment view"
              className="flex rounded-lg border border-hairline bg-mist p-0.5 max-sm:mb-2"
            >
              {(["List", "Calendar"] as const).map((mode) => (
                <Button
                  key={mode}
                  size="xs"
                  variant="ghost"
                  aria-pressed={view === mode}
                  onClick={() => setView(mode)}
                  className={cn(
                    "px-3",
                    view === mode
                      ? "bg-white text-burnt shadow-card-sm hover:bg-white"
                      : "text-muted"
                  )}
                >
                  <Icon
                    name={mode === "List" ? "list" : "calendar"}
                    className="size-4"
                  />
                  {mode}
                </Button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 border-t border-hairline p-3 sm:p-4">
            <SearchField
              className="min-w-0 grow sm:w-64 sm:max-w-80"
              placeholder="Search service or booking reference"
              aria-label="Search appointments"
              value={query}
              maxLength={80}
              onChange={(event) => {
                setQuery(event.target.value);
                setDay(null);
              }}
            />
            <SelectField
              compact
              floating
              ariaLabel="Filter by status"
              className="min-w-0 flex-[1.2] sm:flex-none sm:basis-44"
              value={status}
              options={[
                { value: "all", label: "All statuses" },
                ...statuses.map((value) => ({ value, label: value })),
              ]}
              onChange={(value) => {
                setStatus(value);
                setDay(null);
              }}
            />
            <SelectField
              compact
              floating
              ariaLabel="Filter by date"
              className="min-w-0 flex-1 sm:flex-none sm:basis-40"
              value={date}
              options={dateOptions}
              onChange={(value) => {
                setDate(value);
                setDay(null);
              }}
            />
            <p className="flex w-full items-center gap-1.5 text-xs font-semibold text-muted sm:ml-auto sm:w-auto">
              <Icon name="clock" className="size-4" />
              {manilaTimeLabel}
            </p>
          </div>
        </Surface>

        <div
          id="customer-appointment-results"
          role="tabpanel"
          aria-labelledby={`appointment-tab-${group.id}`}
          tabIndex={0}
          ref={resultsRef}
          className="min-w-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-glyph"
        >
          {loadFailed ? (
            <Surface className="border border-hairline text-center">
              <EmptyState
                compact
                title="Couldn’t load appointments"
                description="Please try loading your appointments again."
              />
              <Button
                variant="brand"
                onClick={() => {
                  setClearedError(true);
                  router.refresh();
                }}
              >
                Try again
              </Button>
            </Surface>
          ) : (
            <div
              className={cn(
                "grid min-w-0 gap-4",
                view === "Calendar" &&
                  "items-start lg:grid-cols-[minmax(20rem,22rem)_minmax(0,1fr)]"
              )}
            >
              {view === "Calendar" && (
                <CustomerAppointmentCalendar
                  selectedDay={selectedDay}
                  today={today}
                  bookings={filtered}
                  onSelect={setDay}
                />
              )}
              <div className="min-w-0 space-y-3">
                {view === "Calendar" && (
                  <h2 className="text-base font-semibold text-ink">
                    {longDayFormat.format(dateFromKey(selectedDay))}
                  </h2>
                )}
                <p role="status" className="sr-only">
                  {visible.length}{" "}
                  {visible.length === 1 ? "appointment" : "appointments"}
                </p>
                {visible.length > 0 ? (
                  <ul className="grid gap-3">
                    {visible.map((booking) => (
                      <li key={booking.id} className="min-w-0">
                        <CustomerAppointmentRow
                          booking={booking}
                          businessName={businessName}
                          slug={slug}
                          onOpen={setDialog}
                        />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Surface className="border border-hairline text-center">
                    <EmptyState
                      compact
                      title={
                        view === "Calendar"
                          ? "No appointments on this date"
                          : filtersActive
                            ? "No matching appointments"
                            : emptyTitles[group.id]
                      }
                      description={
                        filtersActive
                          ? "Try changing your search or clearing the filters."
                          : "Book an appointment to plan your next visit to the studio."
                      }
                    />
                    <div className="flex flex-wrap justify-center gap-2">
                      {filtersActive && <Button variant="outline" onClick={clearFilters}>Clear filters</Button>}
                      <CustomerBookAppointmentButton />
                    </div>
                  </Surface>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <CustomerDialogs
        dialog={dialog}
        tenantId={tenantId}
        rules={rules}
        today={today}
        businessName={businessName}
        slug={slug}
        onClose={() => setDialog(null)}
        onOpen={setDialog}
        onRescheduled={handleRescheduled}
        onCancelled={handleCancelled}
        onReviewed={handleReviewed}
      />
      {reviewSubmitted && <CustomerReviewSuccessDialog onClose={() => setReviewSubmitted(false)} />}
      <ToastRegion
        toasts={toast ? [toast] : []}
        onDismiss={() => setToast(null)}
      />
    </>
  );
}
