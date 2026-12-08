"use client";

import type { JSX, ReactNode } from "react";
import Link from "next/link";
import { Icon } from "@/components/admin/icon";
import { PageHeading, Surface } from "@/components/admin/primitives";
import { AppointmentStatusPill } from "@/components/merchant/appointment-status-pill";
import { EmptyState } from "@/components/ui/empty-state";
import type { CustomerDashboardAppointment } from "@/features/customer-dashboard";
import { CustomerVisitSummary } from "./customer-visit-summary";
import { useTenant } from "@/providers/tenant-provider";
import { CustomerAppointmentRow } from "./customer-appointment-row";
import { CustomerBookAppointmentButton } from "./customer-book-appointment-button";
import { CustomerBusinessCard } from "./customer-business-card";
import { useCustomerDashboard } from "./customer-dashboard-shell";
import { CustomerRowActions } from "./customer-row-actions";
<<<<<<< HEAD
import { customerDashboardPath, tenantLoginPath } from "@/lib/tenant/login-path";
import {
  formatPreviewPrice, manilaTimeLabel,
} from "./customer-preview-data";
import { CustomerResponsiveDateTimeText } from "./customer-responsive-date-time";
import type { PreviewBooking, PreviewService, PreviewVisit } from "./customer-preview-data";

export function CustomerOverview(): JSX.Element {
  const { businessName, slug } = useTenant();
  const { dashboardData, dashboardMessage, customerName, openDialog } = useCustomerDashboard();
  const firstName = dashboardData?.customerName.trim().split(/\s+/)[0]
    || customerName.trim().split(/\s+/)[0]
    || "there";
  const upcoming = dashboardData?.upcomingAppointments.map(toPreviewBooking) ?? [];
  const recentVisits = dashboardData?.recentVisits.map(toPreviewVisit) ?? [];
=======
import { bookingDate, bookingDay, bookingTime, bookingTitle, timezoneLabel } from "@/features/customer-appointments/model";
import { formatPeso } from "@/lib/payments";

export function CustomerOverview(): JSX.Element {
  const { businessName, slug } = useTenant();
  const { name, bookings, timezone, unreadCount, openDialog } = useCustomerDashboard();
  const upcoming = bookings.filter((booking) => booking.group === "upcoming")
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const visits = bookings.filter((booking) => booking.status === "completed")
    .sort((a, b) => b.startsAt.localeCompare(a.startsAt));
  const next = upcoming[0];
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577

  return (
    <>
      <PageHeading
<<<<<<< HEAD
        title={`Welcome Back, ${firstName}`}
=======
        title={`Welcome Back, ${name.trim().split(/\s+/)[0] ?? name}`}
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577
        description={`View your upcoming appointments, check-in passes, and recent visits with ${businessName}.`}
        actions={<CustomerBookAppointmentButton />}
      />

<<<<<<< HEAD
      {dashboardData
        ? <CustomerVisitSummary status="ready" metrics={dashboardData.metrics} />
        : <CustomerVisitSummary status="unavailable" message={dashboardMessage === "Sign in to see your customer dashboard."
          ? <><Link href={`${tenantLoginPath(slug, customerDashboardPath(slug))}&audience=customer`} className="font-semibold underline">Sign in</Link> to see your visit summary.</>
          : dashboardMessage ?? "Your customer dashboard is temporarily unavailable."} />}
=======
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
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577

      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <Surface aria-labelledby="customer-upcoming" className="min-w-0 rounded-xl border border-hairline p-0!">
          <OverviewSectionHeader id="customer-upcoming" title="Upcoming Appointments"
            description={<><Icon name="clock" className="size-4" />{timezoneLabel(timezone)}</>}
            href={`/${slug}/customer/bookings`} linkLabel="View all bookings" />
          {upcoming.length ? (
            <ul className="max-h-96 divide-y divide-hairline overflow-y-auto overscroll-contain">
              {upcoming.map((booking) => (
                <CustomerAppointmentRow key={booking.id} booking={booking} />
              ))}
            </ul>
          ) : dashboardData ? (
            <EmptyState compact title="No Upcoming Appointments" description="When you book a visit, it will appear here." className="px-4" />
          ) : (
            <p className="px-4 py-5 text-sm text-muted">Upcoming appointments are unavailable.</p>
          )}
        </Surface>

        <Surface aria-labelledby="customer-recent" className="min-w-0 rounded-xl border border-hairline p-0!">
          <OverviewSectionHeader id="customer-recent" title="Recent Visits & Quick Rebook"
            description="Revisit a service or pull up a receipt."
            href={`/${slug}/customer/receipts`} linkLabel="View visit history" />
<<<<<<< HEAD
          {recentVisits.length ? (
            <ul className="divide-y divide-hairline">
              {recentVisits.slice(0, 2).map((visit) => (
                <li key={visit.id} className="@container px-4 py-5 sm:px-6">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
                    <div className="min-w-0 space-y-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 @min-[25rem]:flex-nowrap">
                          <h3 className="min-w-0 wrap-anywhere font-semibold text-ink">{visit.service.name}</h3>
                          <AppointmentStatusPill status="Completed" className="shrink-0 rounded-full!" />
                        </div>
                        <p className="mt-0.5 wrap-anywhere text-sm text-muted">With {visit.service.specialist}</p>
                      </div>
                      <div className="flex flex-wrap items-start gap-x-3 gap-y-1 text-sm text-body">
                        <time dateTime={visit.startsAt} className="flex items-start gap-1.5 font-semibold">
                          <Icon name="calendar" className="mt-0.5 size-4 text-glyph" />
                          <CustomerResponsiveDateTimeText value={visit.startsAt} />
                        </time>
                        <span>{formatPreviewPrice(visit.service.price)}</span>
                      </div>
=======
          {visits.length === 0 && <EmptyState compact title="No Visits Yet" description="Finished visits and their receipts will appear here." className="px-4" />}
          <ul className="divide-y divide-hairline">
            {visits.slice(0, 2).map((visit) => (
              <li key={visit.id} className="@container px-4 py-5 sm:px-6">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
                  <div className="min-w-0 space-y-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 @min-[25rem]:flex-nowrap">
                        <h3 className="min-w-0 wrap-anywhere font-semibold text-ink">{bookingTitle(visit)}</h3>
                        <AppointmentStatusPill status="Completed" className="shrink-0 rounded-full!" />
                      </div>
                      {visit.staffName && <p className="mt-0.5 wrap-anywhere text-sm text-muted">With {visit.staffName}</p>}
                    </div>
                    <div className="flex flex-wrap items-start gap-x-3 gap-y-1 text-sm text-body">
                      <time dateTime={visit.startsAt} className="flex items-start gap-1.5 font-semibold">
                        <Icon name="calendar" className="mt-0.5 size-4 text-glyph" />
                        <span>{bookingDate(visit.startsAt, visit.timezone)}</span>
                      </time>
                      <span>{formatPeso(visit.totalCents)}</span>
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577
                    </div>
                    <CustomerRowActions
                      primary={{ label: "Book Again", variant: "outline", onClick: () => openDialog({ kind: "book", service: visit.service }) }}
                      menuLabel={`More actions for ${visit.service.name} visit`}
                      items={[{ label: "View Receipt", onClick: () => openDialog({ kind: "receipt", visit }) }]}
                    />
                  </div>
<<<<<<< HEAD
                </li>
              ))}
            </ul>
          ) : dashboardData ? (
            <EmptyState compact title="No Recent Visits" description="Completed appointments will appear here." className="px-4" />
          ) : (
            <p className="px-4 py-5 text-sm text-muted">Recent visits are unavailable.</p>
          )}
=======
                  <CustomerRowActions
                    primary={{ label: "Book Again", variant: "outline", onClick: () => openDialog({ kind: "book", serviceIds: visit.serviceIds }) }}
                    menuLabel={`More actions for ${bookingTitle(visit)} visit`}
                    items={visit.payments.length ? [{ label: "View Receipt", onClick: () => openDialog({ kind: "receipt", booking: visit }) }] : []}
                  />
                </div>
              </li>
            ))}
          </ul>
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577
        </Surface>
      </div>

      <CustomerBusinessCard />
    </>
  );
}

function toPreviewService(appointment: CustomerDashboardAppointment): PreviewService {
  return {
    name: appointment.serviceNames.join(", ") || "Appointment",
    specialist: appointment.specialist,
    duration: appointment.durationMinutes,
    price: appointment.totalCents / 100,
  };
}

function toPreviewBooking(appointment: CustomerDashboardAppointment): PreviewBooking {
  return {
    id: appointment.id,
    services: [toPreviewService(appointment)],
    serviceIds: appointment.serviceIds,
    specialist: appointment.specialist,
    staffId: appointment.staffId,
    branchId: appointment.branchId,
    startsAt: appointment.startsAt,
    status: appointment.status === "confirmed" ? "Confirmed" : "Pending approval",
  };
}

function toPreviewVisit(appointment: CustomerDashboardAppointment): PreviewVisit {
  return {
    id: appointment.id,
    service: toPreviewService(appointment),
    startsAt: appointment.startsAt,
    receiptNumber: `RC-${appointment.id.slice(0, 8).toUpperCase()}`,
    reference: appointment.id,
    method: "Card",
  };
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
        <p className="mt-1 flex items-center gap-1.5 text-xs leading-4 text-muted">{description}</p>
      </div>
      <Link href={href} className="inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-sm text-xs font-semibold text-muted underline-offset-4 hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-glyph">
        {linkLabel}
        <Icon name="arrow-right" className="size-4" />
      </Link>
    </div>
  );
}
