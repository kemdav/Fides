"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import type { JSX, KeyboardEvent } from "react";
import { Icon } from "@/components/admin/icon";
import { PageHeading, Surface } from "@/components/admin/primitives";
import { Button, buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchField } from "@/components/ui/search-field";
import { SelectField } from "@/components/ui/select-field";
import { BOOKING_STATUS, bookingDayKey, bookingTitle } from "@/features/customer-appointments/model";
import type { BookingGroup, BookingStatus } from "@/features/customer-appointments/model";
import { cn } from "@/lib/utils";
import { useTenant } from "@/providers/tenant-provider";
import { useCustomerDashboard } from "../customer-dashboard-shell";
import { CustomerAppointmentCalendar, dayHeading } from "./customer-appointment-calendar";
import { CustomerAppointmentRow } from "./customer-appointment-row";

const dateOptions = [
  { value: "all", label: "Any date" },
  { value: "today", label: "Today" },
  { value: "month", label: "This month" },
  { value: "next", label: "Next 30 days" },
  { value: "previous", label: "Last 30 days" },
] as const;
type DateFilter = (typeof dateOptions)[number]["value"];
const groups = [
  { id: "upcoming", label: "Upcoming" },
  { id: "past", label: "Past" },
  { id: "closed", label: "Cancelled / Declined" },
] as const satisfies readonly { id: BookingGroup; label: string }[];
type Group = (typeof groups)[number];
const shiftDay = (day: string, offset: number): string =>
  new Date(Date.parse(`${day}T12:00:00Z`) + offset * 86_400_000).toISOString().slice(0, 10);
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
    case "next": return day >= today && day <= shiftDay(today, 29);
    case "previous": return day <= today && day >= shiftDay(today, -29);
  }
}

export function CustomerAppointmentsView(): JSX.Element {
  const { businessName, slug } = useTenant();
  const { bookings, today, openDialog } = useCustomerDashboard();
  const [group, setGroup] = useState<Group>(groups[0]);
  const [view, setView] = useState<"List" | "Calendar">("List");
  const [status, setStatus] = useState<BookingStatus | "all">("all");
  const [date, setDate] = useState<DateFilter>("all");
  const [query, setQuery] = useState("");
  const [day, setDay] = useState<string | null>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const terms = query.trim().toLowerCase();
  const inGroup = bookings.filter((booking) => booking.group === group.id);
  const statuses = [...new Set(inGroup.map((booking) => booking.status))];
  const filtered = inGroup.filter((booking) => (
    (status === "all" || booking.status === status) &&
    (bookingTitle(booking).toLowerCase().includes(terms) || booking.reference.toLowerCase().includes(terms)) &&
    dateMatches(bookingDayKey(booking.startsAt, booking.timezone), today, date)
  )).sort((a, b) => group.id === "upcoming" ? a.startsAt.localeCompare(b.startsAt) : b.startsAt.localeCompare(a.startsAt));
  const firstMatch = filtered[0];
  const selectedDay = day ?? (firstMatch ? bookingDayKey(firstMatch.startsAt, firstMatch.timezone) : today);
  const visible = view === "List" ? filtered : filtered.filter((booking) => bookingDayKey(booking.startsAt, booking.timezone) === selectedDay);
  const filtersActive = Boolean(terms || status !== "all" || date !== "all");

  function selectGroup(next: Group): void {
    setGroup(next);
    setStatus("all");
    setDay(null);
  }

  function handleTabKey(event: KeyboardEvent<HTMLButtonElement>, index: number): void {
    const count = groups.length;
    const destinations: Record<string, number> = { ArrowLeft: (index + count - 1) % count, ArrowRight: (index + 1) % count, Home: 0, End: count - 1 };
    const next = groups[destinations[event.key] ?? -1];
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

  const bookLink = (
    <Link href={`/${slug}/services`} className={buttonClasses({ variant: "brand", size: "form" })}>
      <Icon name="calendar" className="size-5" />Book appointment
    </Link>
  );

  return (
    <>
      <div className="flex min-w-0 flex-col gap-5">
        <PageHeading title="My Bookings" description="Manage your bookings and check-in passes." actions={bookLink} />

        <Surface className="min-w-0 border border-hairline p-0!">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 pt-2 sm:px-5">
            <div ref={tabsRef} role="tablist" aria-label="Appointment status groups" className="flex min-w-0 flex-wrap gap-x-1 sm:gap-x-4">
              {groups.map((tab, index) => {
                const active = group.id === tab.id;
                const count = bookings.filter((booking) => booking.group === tab.id).length;

                return (
                  <button key={tab.id} id={`appointment-tab-${tab.id}`} type="button" role="tab" aria-selected={active}
                    aria-controls="customer-appointment-results" tabIndex={active ? 0 : -1}
                    onClick={() => selectGroup(tab)} onKeyDown={(event) => handleTabKey(event, index)}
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
          </div>
        </Surface>

        <div id="customer-appointment-results" role="tabpanel" aria-labelledby={`appointment-tab-${group.id}`} tabIndex={0}
          className="min-w-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-glyph">
          <div className={cn("grid min-w-0 gap-4", view === "Calendar" && "items-start lg:grid-cols-[minmax(20rem,22rem)_minmax(0,1fr)]")}>
            {view === "Calendar" && <CustomerAppointmentCalendar selectedDay={selectedDay} today={today} bookings={filtered} onSelect={setDay} />}
            <div className="min-w-0 space-y-3">
              {view === "Calendar" && <h2 className="text-base font-semibold text-ink">{dayHeading(selectedDay)}</h2>}
              <p role="status" className="sr-only">{visible.length} {visible.length === 1 ? "appointment" : "appointments"}</p>
              {visible.length > 0 ? (
                <ul className="grid gap-3">
                  {visible.map((booking) => (
                    <li key={booking.id} className="min-w-0">
                      <CustomerAppointmentRow booking={booking} businessName={businessName} slug={slug} onOpen={openDialog} />
                    </li>
                  ))}
                </ul>
              ) : (
                <Surface className="border border-hairline text-center">
                  <EmptyState compact title={view === "Calendar" ? "No appointments on this date" : filtersActive ? "No matching appointments" : emptyTitles[group.id]}
                    description={filtersActive ? "Try changing your search or clearing the filters." : "Book an appointment to plan your next visit."} />
                  <div className="flex flex-wrap justify-center gap-2">
                    {filtersActive && <Button variant="outline" onClick={clearFilters}>Clear filters</Button>}
                    {bookLink}
                  </div>
                </Surface>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
