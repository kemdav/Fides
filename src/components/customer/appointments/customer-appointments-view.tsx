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
import { BOOKING_STATUS, bookingDayKey, bookingLongDay, bookingTitle, timezoneLabel } from "@/features/customer-appointments/model";
import type { BookingGroup, BookingStatus, CustomerBooking } from "@/features/customer-appointments/model";
import { addDaysToDateKey } from "@/lib/booking/availability";
import { cn } from "@/lib/utils";
import { useTenant } from "@/providers/tenant-provider";
<<<<<<< HEAD
import { CustomerBookAppointmentButton } from "../customer-book-appointment-button";
=======
import { useCustomerDashboard } from "../customer-dashboard-shell";
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577
import { CustomerAppointmentCalendar } from "./customer-appointment-calendar";
import { CustomerAppointmentRow } from "./customer-appointment-row";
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
const appointmentGroups: readonly { id: BookingGroup; label: string }[] = [
  { id: "upcoming", label: "Upcoming" },
  { id: "past", label: "Past" },
  { id: "closed", label: "Cancelled / Declined" },
];
const emptyTitles: Record<BookingGroup, string> = {
  upcoming: "No upcoming appointments",
  past: "No past appointments",
  closed: "No cancelled or declined appointments",
};

function dateMatches(day: string, today: string, filter: DateFilter): boolean {
  switch (filter) {
    case "all": return true;
    case "today": return day === today;
    case "month": return day.slice(0, 7) === today.slice(0, 7);
    case "next": return day >= today && day <= addDaysToDateKey(today, 29);
    case "previous": return day <= today && day >= addDaysToDateKey(today, -29);
  }
}

export function CustomerAppointmentsView(): JSX.Element {
  const { businessName, slug } = useTenant();
  const { bookings, catalog, timezone, today } = useCustomerDashboard();
  const router = useRouter();
  const [group, setGroup] = useState<BookingGroup>("upcoming");
  const [view, setView] = useState<"List" | "Calendar">("List");
  const [status, setStatus] = useState<BookingStatus | "all">("all");
  const [date, setDate] = useState<DateFilter>("all");
  const [query, setQuery] = useState("");
  const [day, setDay] = useState<string | null>(null);
  const [dialog, setDialog] = useState<CustomerDialog | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const terms = query.trim().toLowerCase();
  const keyOf = (booking: CustomerBooking): string => bookingDayKey(booking.startsAt, booking.timezone);
  const inGroup = bookings.filter((booking) => booking.group === group);
  const statuses = [...new Set(inGroup.map((booking) => booking.status))];
  const filtered = inGroup.filter((booking) => (
    (status === "all" || booking.status === status) &&
    (bookingTitle(booking).toLowerCase().includes(terms) || booking.reference.toLowerCase().includes(terms)) &&
    dateMatches(keyOf(booking), today, date)
  )).sort((a, b) => group === "upcoming" ? a.startsAt.localeCompare(b.startsAt) : b.startsAt.localeCompare(a.startsAt));
  const firstMatch = filtered[0];
  const selectedDay = day ?? (firstMatch ? keyOf(firstMatch) : today);
  const visible = view === "List" ? filtered : filtered.filter((booking) => keyOf(booking) === selectedDay);
  const filtersActive = Boolean(terms || status !== "all" || date !== "all");

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function selectGroup(next: BookingGroup): void {
    setGroup(next);
    setStatus("all");
    setDay(null);
  }

  function handleTabKey(event: KeyboardEvent<HTMLButtonElement>, index: number): void {
    const count = appointmentGroups.length;
    const destinations: Record<string, number> = { ArrowLeft: (index + count - 1) % count, ArrowRight: (index + 1) % count, Home: 0, End: count - 1 };
    const next = appointmentGroups[destinations[event.key] ?? -1];
    if (!next) return;
    event.preventDefault();
    selectGroup(next.id);
    tabsRef.current?.querySelector<HTMLButtonElement>(`#appointment-tab-${next.id}`)?.focus();
  }

  function clearFilters(): void {
    setQuery("");
    setStatus("all");
    setDate("all");
    setDay(null);
  }

  function done(message: string, target: BookingGroup): void {
    setGroup(target);
    clearFilters();
    setDialog(null);
    setToast({ id: crypto.randomUUID(), type: "success", title: message });
    router.refresh();
    window.requestAnimationFrame(() => resultsRef.current?.focus({ preventScroll: true }));
  }

<<<<<<< HEAD
  function saveBooking(slot: BookingSelection & { startsAt: string }, original?: PreviewBooking): void {
    const at = new Date().toISOString();
    if (original) {
      const pending = previewServices[original.serviceId].rescheduleRequiresApproval;
      const message = pending ? "Reschedule requested · Pending approval" : "Appointment rescheduled";
      const booking: PreviewBooking = {
        ...original, startsAt: slot.startsAt, status: pending ? "Pending approval" : "Confirmed",
        updates: [...original.updates, { at, message }],
      };
      setBookings((current) => current.map((item) => item.reference === booking.reference ? booking : item));
      showBookingIn(appointmentGroups[0], slot.startsAt, message);
      return;
    }

    setBookings((current) => {
      const sequence = Math.max(...current.map(({ reference }) => Number(reference.slice(3)))) + 1;
      return [...current, {
        ...slot, reference: `AP-${sequence}`, status: "Pending approval", deposit: 0, discount: 0, paid: 0,
        updates: [{ at, message: "Appointment requested" }],
      }];
    });
    showBookingIn(appointmentGroups[0], slot.startsAt, "Appointment requested · Pending approval");
  }

  function cancelBooking(booking: PreviewBooking, terms: Pick<Cancellation, "fee" | "refund">): void {
    const message = booking.status === "Pending approval" ? "Appointment request cancelled" : "Appointment cancelled";
    const cancelled: PreviewBooking = {
      ...booking, status: "Cancelled", cancellation: { ...terms, reason: "Cancelled by you" },
      updates: [...booking.updates, { at: new Date().toISOString(), message }],
    };
    setBookings((current) => current.map((item) => item.reference === booking.reference ? cancelled : item));
    showBookingIn(appointmentGroups[2], booking.startsAt, terms.refund > 0 ? `${message} · Refund pending` : message);
  }
=======
  const book = (): void => setDialog({ kind: "book" });
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577

  return (
    <>
      <div className="flex min-w-0 flex-col gap-5">
        <PageHeading title="My Bookings" description="Manage your bookings, check-in passes, and receipts."
          actions={<CustomerBookAppointmentButton />} />

        <Surface className="min-w-0 border border-hairline p-0!">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 pt-2 sm:px-5">
            <div ref={tabsRef} role="tablist" aria-label="Appointment status groups" className="flex min-w-0 flex-wrap gap-x-1 sm:gap-x-4">
              {appointmentGroups.map((tab, index) => {
                const active = group === tab.id;
                const count = bookings.filter((booking) => booking.group === tab.id).length;

                return (
                  <button key={tab.id} id={`appointment-tab-${tab.id}`} type="button" role="tab" aria-selected={active}
                    aria-controls="customer-appointment-results" tabIndex={active ? 0 : -1}
                    onClick={() => selectGroup(tab.id)} onKeyDown={(event) => handleTabKey(event, index)}
                    className={cn("inline-flex min-h-11 items-center gap-1.5 rounded-t-md border-b-2 px-2 py-2 text-xs font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus sm:text-sm",
                      active ? "border-burnt text-burnt" : "border-transparent text-muted hover:bg-mist hover:text-ink")}>
                    {tab.label}
                    <span className={cn("min-w-5 rounded-full px-1.5 py-0.5 text-center text-xs leading-4 tabular-nums",
                      active ? "bg-brand-tint text-burnt" : "bg-mist text-muted")}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
            <div role="group" aria-label="Appointment view" className="flex rounded-lg border border-hairline bg-mist p-0.5 max-sm:mb-2">
              {(["List", "Calendar"] as const).map((mode) => (
                <Button key={mode} size="xs" variant="ghost" aria-pressed={view === mode} onClick={() => setView(mode)}
                  className={cn("px-3", view === mode ? "bg-white text-burnt shadow-card-sm hover:bg-white" : "text-muted")}>
                  <Icon name={mode === "List" ? "list" : "calendar"} className="size-4" />{mode}
                </Button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 border-t border-hairline p-3 sm:p-4">
            <SearchField className="min-w-0 grow sm:w-64 sm:max-w-80" placeholder="Search service or booking reference" aria-label="Search appointments"
              value={query} maxLength={80} onChange={(event) => { setQuery(event.target.value); setDay(null); }} />
            <SelectField compact floating ariaLabel="Filter by status" className="min-w-0 flex-[1.2] sm:flex-none sm:basis-44" value={status}
              options={[{ value: "all", label: "All statuses" }, ...statuses.map((value) => ({ value, label: BOOKING_STATUS[value].label }))]}
              onChange={(value) => { setStatus(value); setDay(null); }} />
            <SelectField compact floating ariaLabel="Filter by date" className="min-w-0 flex-1 sm:flex-none sm:basis-40" value={date}
              options={dateOptions} onChange={(value) => { setDate(value); setDay(null); }} />
            <p className="flex w-full items-center gap-1.5 text-xs font-semibold text-muted sm:ml-auto sm:w-auto">
              <Icon name="clock" className="size-4" />{timezoneLabel(timezone)}
            </p>
          </div>
        </Surface>

        <div id="customer-appointment-results" role="tabpanel" aria-labelledby={`appointment-tab-${group}`} tabIndex={0} ref={resultsRef}
          className="min-w-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-glyph">
            <div className={cn("grid min-w-0 gap-4", view === "Calendar" && "items-start lg:grid-cols-[minmax(20rem,22rem)_minmax(0,1fr)]")}>
              {view === "Calendar" && <CustomerAppointmentCalendar selectedDay={selectedDay} today={today} bookings={filtered} onSelect={setDay} />}
              <div className="min-w-0 space-y-3">
                {view === "Calendar" && <h2 className="text-base font-semibold text-ink">{bookingLongDay(`${selectedDay}T12:00:00Z`, "UTC")}</h2>}
                <p role="status" className="sr-only">{visible.length} {visible.length === 1 ? "appointment" : "appointments"}</p>
                {visible.length > 0 ? (
                  <ul className="grid gap-3">
                    {visible.map((booking) => (
                      <li key={booking.id} className="min-w-0">
                        <CustomerAppointmentRow booking={booking} businessName={businessName} onOpen={setDialog} />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Surface className="border border-hairline text-center">
                    <EmptyState compact title={view === "Calendar" ? "No appointments on this date" : filtersActive ? "No matching appointments" : emptyTitles[group]}
                      description={filtersActive ? "Try changing your search or clearing the filters." : "Book an appointment to plan your next visit."} />
                    <div className="flex flex-wrap justify-center gap-2">
                      {filtersActive && <Button variant="outline" onClick={clearFilters}>Clear filters</Button>}
                      <CustomerBookAppointmentButton />
                    </div>
                  </Surface>
                )}
              </div>
            </div>
        </div>
      </div>
      <CustomerDialogs dialog={dialog} catalog={catalog} businessName={businessName} slug={slug}
        onClose={() => setDialog(null)} onOpen={setDialog} onDone={done} />
      <ToastRegion toasts={toast ? [toast] : []} onDismiss={() => setToast(null)} />
    </>
  );
}
