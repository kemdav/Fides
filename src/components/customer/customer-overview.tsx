"use client";

import type { JSX, ReactNode } from "react";
import Link from "next/link";
import { Icon } from "@/components/admin/icon";
import { PageHeading, Surface } from "@/components/admin/primitives";
import { AppointmentStatusPill } from "@/components/merchant/appointment-status-pill";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { CustomerDashboardAppointment } from "@/features/customer-dashboard";
import { CustomerVisitSummary } from "./customer-visit-summary";
import { useTenant } from "@/providers/tenant-provider";
import { CustomerAppointmentRow } from "./customer-appointment-row";
import { CustomerBusinessCard } from "./customer-business-card";
import { useCustomerDashboard } from "./customer-dashboard-shell";
import { CustomerRowActions } from "./customer-row-actions";
import { customerDashboardPath, tenantLoginPath } from "@/lib/tenant/login-path";
import {
  formatPreviewPrice, manilaTimeLabel,
} from "./customer-preview-data";
import { CustomerResponsiveDateTimeText } from "./customer-responsive-date-time";
import type { PreviewBooking, PreviewService, PreviewVisit } from "./customer-preview-data";

export function CustomerOverview(): JSX.Element {
  const { businessName, slug } = useTenant();
  const { dashboardData, dashboardMessage, customerName, unreadCount, openDialog } = useCustomerDashboard();
  const firstName = dashboardData?.customerName.trim().split(/\s+/)[0]
    || customerName.trim().split(/\s+/)[0]
    || "there";
  const upcoming = dashboardData?.upcomingAppointments.map(toPreviewBooking) ?? [];
  const recentVisits = dashboardData?.recentVisits.map(toPreviewVisit) ?? [];

  return (
    <>
      <PageHeading
        title={`Welcome Back, ${firstName}`}
        description={`View your upcoming appointments, check-in passes, and recent visits with ${businessName}.`}
        actions={
          <Button variant="brand" aria-haspopup="dialog" onClick={() => openDialog({ kind: "book" })} className="shrink-0">
            <span aria-hidden="true" className="text-lg leading-none">+</span>
            Book Appointment
          </Button>
        }
      />

      {dashboardData
        ? <CustomerVisitSummary status="ready" metrics={{ ...dashboardData.metrics, unreadUpdates: unreadCount }} />
        : <CustomerVisitSummary status="unavailable" message={dashboardMessage === "Sign in to see your customer dashboard."
          ? <><Link href={`${tenantLoginPath(slug, customerDashboardPath(slug))}&audience=customer`} className="font-semibold underline">Sign in</Link> to see your visit summary.</>
          : dashboardMessage ?? "Your customer dashboard is temporarily unavailable."} />}

      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <Surface aria-labelledby="customer-upcoming" className="min-w-0 rounded-xl border border-hairline p-0!">
          <OverviewSectionHeader id="customer-upcoming" title="Upcoming Appointments"
            description={<><Icon name="clock" className="size-4" />{manilaTimeLabel}</>}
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
                    </div>
                    <CustomerRowActions
                      primary={{ label: "Book Again", variant: "outline", onClick: () => openDialog({ kind: "book", service: visit.service }) }}
                      menuLabel={`More actions for ${visit.service.name} visit`}
                      items={[{ label: "View Receipt", onClick: () => openDialog({ kind: "receipt", visit }) }]}
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : dashboardData ? (
            <EmptyState compact title="No Recent Visits" description="Completed appointments will appear here." className="px-4" />
          ) : (
            <p className="px-4 py-5 text-sm text-muted">Recent visits are unavailable.</p>
          )}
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
