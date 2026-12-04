"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { JSX, KeyboardEvent } from "react";
import { Icon } from "@/components/admin/icon";
import { PageContent, PageHeading, Surface } from "@/components/admin/primitives";
import { Button, buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchField } from "@/components/ui/search-field";
import { SelectField } from "@/components/ui/select-field";
import { ToastRegion } from "@/components/ui/toast-region";
import type { ToastMessage } from "@/components/ui/toast-region";
import { getManilaDateKey } from "@/lib/date-utils";
import { cn } from "@/lib/utils";
import { useTenant } from "@/providers/tenant-provider";
import { CustomerAppointmentCalendar } from "./customer-appointment-calendar";
import { CustomerAppointmentRow } from "./customer-appointment-row";
import { CustomerDialogs } from "./customer-dialogs";
import type { CustomerDialog } from "./customer-dialogs";
import {
  appointmentGroups, createPreviewBookings, dateFromKey, longDayFormat,
  manilaTimeLabel, previewServices, shiftDay,
} from "./customer-preview-data";
import type { AppointmentGroup, AppointmentStatus, BookingSelection, Cancellation, PreviewBooking } from "./customer-preview-data";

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
    case "all": return true;
    case "today": return day === today;
    case "month": return day.slice(0, 7) === today.slice(0, 7);
    case "next": return day >= today && day <= shiftDay(today, 29);
    case "previous": return day <= today && day >= shiftDay(today, -29);
  }
}

export function CustomerAppointmentsView({ today, initialError }: { today: string; initialError: boolean }): JSX.Element {
  const { businessName, slug } = useTenant();
  const [bookings, setBookings] = useState(() => createPreviewBookings(today));
  const [group, setGroup] = useState<AppointmentGroup>(appointmentGroups[0]);
  const [view, setView] = useState<"List" | "Calendar">("List");
  const [status, setStatus] = useState<AppointmentStatus | "all">("all");
  const [date, setDate] = useState<DateFilter>("all");
  const [query, setQuery] = useState("");
  const [day, setDay] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(initialError);
  const [dialog, setDialog] = useState<CustomerDialog | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const terms = query.trim().toLowerCase();
  const statuses: readonly AppointmentStatus[] = group.statuses;
  const filtered = bookings.filter((booking) => (
    statuses.includes(booking.status) && (status === "all" || booking.status === status) &&
    (previewServices[booking.serviceId].name.toLowerCase().includes(terms) || booking.reference.toLowerCase().includes(terms)) &&
    dateMatches(getManilaDateKey(booking.startsAt), today, date)
  )).sort((a, b) => group.id === "upcoming" ? a.startsAt.localeCompare(b.startsAt) : b.startsAt.localeCompare(a.startsAt));
  const firstMatch = filtered[0];
  const selectedDay = day ?? (firstMatch ? getManilaDateKey(firstMatch.startsAt) : today);
  const visible = view === "List" ? filtered : filtered.filter(({ startsAt }) => getManilaDateKey(startsAt) === selectedDay);
  const filtersActive = Boolean(terms || status !== "all" || date !== "all");

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function notify(title: string): void {
    setToast({ id: crypto.randomUUID(), type: "success", title });
  }

  function selectGroup(next: AppointmentGroup): void {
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
    selectGroup(next);
    tabsRef.current?.querySelector<HTMLButtonElement>(`#appointment-tab-${next.id}`)?.focus();
  }

  function clearFilters(): void {
    setQuery("");
    setStatus("all");
    setDate("all");
    setDay(null);
  }

  function showBookingIn(target: AppointmentGroup, startsAt: string, message: string): void {
    setGroup(target);
    clearFilters();
    setDay(getManilaDateKey(startsAt));
    setLoadFailed(false);
    setDialog(null);
    notify(message);
    window.requestAnimationFrame(() => resultsRef.current?.focus({ preventScroll: true }));
  }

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

  const book = (): void => setDialog({ kind: "book" });

  return (
    <div className="min-h-dvh bg-powder text-ink">
      <header className="border-b border-hairline bg-white shadow-card-sm">
        <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-x-4 px-4 py-2 sm:px-6 lg:px-8">
          <Link href={`/${slug}`} className="rounded-sm font-display text-2xl leading-tight text-burnt focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-glyph">{businessName}</Link>
          <nav aria-label="Customer navigation">
            <Link href={`/${slug}`} className={buttonClasses({ variant: "ghost", size: "xs", className: "px-2 text-muted sm:px-3" })}>
              Studio website <Icon name="arrow-right" className="size-4" />
            </Link>
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-6xl">
        <PageContent>
          <PageHeading title="My appointments" description="Manage your bookings, check-in passes, and receipts."
            actions={<Button variant="brand" size="form" aria-haspopup="dialog" onClick={book}><Icon name="calendar" className="size-5" />Book appointment</Button>} />

          <Surface className="min-w-0 border border-hairline p-0!">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 pt-2 sm:px-5">
              <div ref={tabsRef} role="tablist" aria-label="Appointment status groups" className="flex min-w-0 flex-wrap gap-x-2 sm:gap-x-4">
                {appointmentGroups.map((tab, index) => (
                  <button key={tab.id} id={`appointment-tab-${tab.id}`} type="button" role="tab" aria-selected={group.id === tab.id}
                    aria-controls="customer-appointment-results" tabIndex={group.id === tab.id ? 0 : -1}
                    onClick={() => selectGroup(tab)} onKeyDown={(event) => handleTabKey(event, index)}
                    className={cn("min-h-11 rounded-t-md border-b-2 px-2 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-glyph",
                      group.id === tab.id ? "border-burnt text-burnt" : "border-transparent text-muted hover:bg-mist hover:text-ink")}>
                    {tab.label}
                  </button>
                ))}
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
                options={[{ value: "all", label: "All statuses" }, ...statuses.map((value) => ({ value, label: value }))]}
                onChange={(value) => { setStatus(value); setDay(null); }} />
              <SelectField compact floating ariaLabel="Filter by date" className="min-w-0 flex-1 sm:flex-none sm:basis-40" value={date}
                options={dateOptions} onChange={(value) => { setDate(value); setDay(null); }} />
              <p className="flex w-full items-center gap-1.5 text-xs font-semibold text-muted sm:ml-auto sm:w-auto">
                <Icon name="clock" className="size-4" />{manilaTimeLabel}
              </p>
            </div>
          </Surface>

          <div id="customer-appointment-results" role="tabpanel" aria-labelledby={`appointment-tab-${group.id}`} tabIndex={0} ref={resultsRef}
            className="min-w-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-glyph">
            {loadFailed ? (
              <Surface className="border border-hairline text-center">
                <EmptyState compact title="Couldn’t load appointments" description="Please try loading your appointments again." />
                <Button variant="brand" onClick={() => setLoadFailed(false)}>Try again</Button>
              </Surface>
            ) : (
              <div className={cn("grid min-w-0 gap-4", view === "Calendar" && "items-start lg:grid-cols-[minmax(20rem,22rem)_minmax(0,1fr)]")}>
                {view === "Calendar" && <CustomerAppointmentCalendar selectedDay={selectedDay} today={today} bookings={filtered} onSelect={setDay} />}
                <div className="min-w-0 space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <h2 className="text-base font-semibold text-ink">{view === "Calendar" ? longDayFormat.format(dateFromKey(selectedDay)) : group.label}</h2>
                    <p role="status" className="text-sm text-muted">{visible.length} {visible.length === 1 ? "appointment" : "appointments"}</p>
                  </div>
                  {visible.length > 0 ? (
                    <ul className="grid gap-3">
                      {visible.map((booking) => (
                        <li key={booking.reference} className="min-w-0">
                          <CustomerAppointmentRow booking={booking} businessName={businessName} onOpen={setDialog} />
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <Surface className="border border-hairline text-center">
                      <EmptyState compact title={view === "Calendar" ? "No appointments on this date" : filtersActive ? "No matching appointments" : emptyTitles[group.id]}
                        description={filtersActive ? "Try changing your search or clearing the filters." : "Book an appointment to plan your next visit to the studio."} />
                      <div className="flex flex-wrap justify-center gap-2">
                        {filtersActive && <Button variant="outline" onClick={clearFilters}>Clear filters</Button>}
                        <Button variant="brand" aria-haspopup="dialog" onClick={book}>Book appointment</Button>
                      </div>
                    </Surface>
                  )}
                </div>
              </div>
            )}
          </div>
          <p className="text-xs text-muted">Sample appointments. Changes reset when you reload the page.</p>
        </PageContent>
      </div>
      <CustomerDialogs dialog={dialog} bookings={bookings} today={today} businessName={businessName} slug={slug}
        onClose={() => setDialog(null)} onOpen={setDialog} onSave={saveBooking} onCancel={cancelBooking} />
      <ToastRegion toasts={toast ? [toast] : []} onDismiss={() => setToast(null)} />
    </div>
  );
}
