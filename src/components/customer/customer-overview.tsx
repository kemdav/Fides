"use client";

import type { JSX, ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/admin/icon";
import { MetricCard } from "@/components/admin/metric-card";
import { PageHeading, StatusPill, Surface } from "@/components/admin/primitives";
import { buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { BOOKING_STATUS, bookingDay, bookingSchedule, bookingTime, bookingTitle } from "@/features/customer-appointments/model";
import type { CustomerBooking } from "@/features/customer-appointments/model";
import { formatPeso } from "@/lib/payments";
import { useTenant } from "@/providers/tenant-provider";
import { CustomerBusinessCard } from "./customer-business-card";
import { useCustomerDashboard } from "./customer-dashboard-shell";
import { CustomerRowActions } from "./customer-row-actions";

const SHOWN = 4;

export function CustomerOverview(): JSX.Element {
  const { businessName, slug } = useTenant();
  const { name, bookings, unreadCount, openDialog } = useCustomerDashboard();
  const router = useRouter();
  const upcoming = bookings.filter((booking) => booking.group === "upcoming")
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const visits = bookings.filter((booking) => booking.status === "completed");
  const next = upcoming[0];

  return (
    <>
      <PageHeading
        title={`Welcome Back, ${name.split(" ")[0]}`}
        description={`View your upcoming appointments, check-in passes, and recent visits with ${businessName}.`}
        actions={
          <Link href={`/${slug}/services`} className={buttonClasses({ variant: "brand", className: "shrink-0" })}>
            <span aria-hidden="true" className="text-lg leading-none">+</span>
            Book Appointment
          </Link>
        }
      />

      <section aria-label="Your visit summary" className="grid min-w-0 grid-cols-2 gap-5 md:grid-cols-3">
        <div className="col-span-2 grid min-w-0 md:col-span-1">
          <MetricCard compact featured label="Next Appointment" icon="calendar"
            value={next ? bookingDay(next.startsAt, next.timezone).replace(/, \d{4}$/, "") : "None scheduled"}
            valueDetail={next ? bookingTime(next.startsAt, next.timezone) : undefined}
            caption={next ? bookingTitle(next) : "Book an appointment to plan your next visit."} />
        </div>
        <MetricCard compact stackOnMobile label="Completed Visits" icon="check-circle" value={visits.length}
          valueSuffix={visits.length === 1 ? " visit" : " visits"} caption="Total visits with this business" />
        <div aria-live="polite" aria-atomic="true" className="grid min-w-0">
          <MetricCard compact stackOnMobile label="Unread Updates" icon="bell" value={unreadCount}
            caption={unreadCount ? "In your notifications" : "You’re all caught up"} />
        </div>
      </section>

      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <Surface aria-labelledby="customer-upcoming" className="min-w-0 rounded-xl border border-hairline p-0!">
          <OverviewSectionHeader id="customer-upcoming" title="Upcoming Appointments"
            description="Open one for its check-in code, or to change it."
            href={`/${slug}/customer/bookings`} linkLabel="View all bookings" />
          {upcoming.length ? (
            <ul className="divide-y divide-hairline">
              {upcoming.slice(0, SHOWN).map((booking) => <UpcomingRow key={booking.id} booking={booking} />)}
            </ul>
          ) : (
            <EmptyState compact title="No Upcoming Appointments" description="When you book a visit, it will appear here." className="px-4" />
          )}
        </Surface>

        <Surface aria-labelledby="customer-recent" className="min-w-0 rounded-xl border border-hairline p-0!">
          <OverviewSectionHeader id="customer-recent" title="Recent Visits & Quick Rebook"
            description="Book a service you have had before."
            href={`/${slug}/customer/bookings`} linkLabel="View visit history" />
          {visits.length ? (
            <ul className="divide-y divide-hairline">
              {visits.slice(0, 2).map((visit) => (
                <li key={visit.id} className="@container px-4 py-5 sm:px-6">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
                    <div className="min-w-0 space-y-2">
                      <div>
                        <h3 className="min-w-0 wrap-anywhere font-semibold text-ink">{bookingTitle(visit)}</h3>
                        {visit.staffName ? <p className="mt-0.5 wrap-anywhere text-sm text-muted">With {visit.staffName}</p> : null}
                      </div>
                      <div className="flex flex-wrap items-start gap-x-3 gap-y-1 text-sm text-body">
                        <time dateTime={visit.startsAt} className="flex items-start gap-1.5 font-semibold">
                          <Icon name="calendar" className="mt-0.5 size-4 text-glyph" />
                          <span>{bookingDay(visit.startsAt, visit.timezone)}</span>
                        </time>
                        <span>{formatPeso(visit.totalCents)}</span>
                      </div>
                    </div>
                    <CustomerRowActions
                      primary={{
                        label: "Book Again",
                        variant: "outline",
                        onClick: () => router.push(`/${slug}/book?service=${encodeURIComponent(visit.serviceIds[0] ?? "")}`),
                      }}
                      menuLabel={`More actions for ${bookingTitle(visit)} visit`}
                      items={[{ label: "View details", onClick: () => openDialog({ kind: "details", booking: visit }) }]}
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState compact title="No Visits Yet" description="Your completed visits will be listed here." className="px-4" />
          )}
        </Surface>
      </div>

      <CustomerBusinessCard />
    </>
  );
}

function UpcomingRow({ booking }: { booking: CustomerBooking }): JSX.Element {
  const { openDialog } = useCustomerDashboard();
  const status = BOOKING_STATUS[booking.status];

  return (
    <li className="@container px-4 py-5 sm:px-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 className="min-w-0 wrap-anywhere font-semibold text-ink">{bookingTitle(booking)}</h3>
            <StatusPill tone={status.tone} className="shrink-0 rounded-full!">{status.label}</StatusPill>
          </div>
          <p className="flex items-start gap-1.5 text-sm font-semibold text-body">
            <Icon name="calendar" className="mt-0.5 size-4 shrink-0 text-glyph" />
            <time dateTime={booking.startsAt}>{bookingSchedule(booking)}</time>
          </p>
          {booking.staffName ? <p className="wrap-anywhere text-sm text-muted">With {booking.staffName}</p> : null}
        </div>
        <CustomerRowActions
          primary={{ label: "View", variant: "brand", onClick: () => openDialog({ kind: "details", booking }) }}
          menuLabel={`More actions for ${bookingTitle(booking)}`}
          items={[
            ...(booking.canReschedule ? [{ label: "Reschedule", onClick: () => openDialog({ kind: "reschedule", booking }) }] : []),
            ...(booking.canCancel ? [{ label: "Cancel booking", tone: "danger" as const, onClick: () => openDialog({ kind: "cancel", booking }) }] : []),
            { label: "View details", onClick: () => openDialog({ kind: "details", booking }) },
          ]}
        />
      </div>
    </li>
  );
}

function OverviewSectionHeader({ id, title, description, href, linkLabel }: {
  id: string;
  title: string;
  description: ReactNode;
  href: string;
  linkLabel: string;
}): JSX.Element {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 border-b border-hairline px-4 py-4 sm:gap-x-4 sm:px-6">
      <div className="min-w-0">
        <h2 id={id} className="wrap-anywhere font-display text-2xl leading-tight">{title}</h2>
        <p className="mt-1 text-xs leading-4 text-muted">{description}</p>
      </div>
      <Link href={href} className="inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-sm text-xs font-semibold text-muted underline-offset-4 hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-glyph">
        {linkLabel}
        <Icon name="arrow-right" className="size-4" />
      </Link>
    </div>
  );
}
