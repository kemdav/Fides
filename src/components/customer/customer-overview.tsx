"use client";

import type { JSX } from "react";
import { Icon } from "@/components/admin/icon";
import { MetricCard } from "@/components/admin/metric-card";
import { PageHeading, Surface } from "@/components/admin/primitives";
import { AppointmentStatusPill } from "@/components/merchant/appointment-status-pill";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useTenant } from "@/providers/tenant-provider";
import { CustomerBusinessCard } from "./customer-business-card";
import { useCustomerDashboard } from "./customer-dashboard-shell";
import {
  formatPreviewAppointment, formatPreviewDay, formatPreviewPrice,
  manilaTimeLabel, previewCustomer,
} from "./customer-preview-data";

export function CustomerOverview(): JSX.Element {
  const { businessName } = useTenant();
  const { bookings, visits, unreadCount, openDialog } = useCustomerDashboard();
  const upcoming = bookings.filter((booking) => booking.status !== "Cancelled")
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const nextAppointment = upcoming[0];

  return (
    <>
      <PageHeading
        title={`Welcome back, ${previewCustomer.firstName}`}
        description={`View your upcoming appointments, check-in passes, and recent visits with ${businessName}.`}
        actions={
          <Button variant="brand" aria-haspopup="dialog" onClick={() => openDialog({ kind: "book" })} className="shrink-0">
            <span aria-hidden="true" className="text-lg leading-none">+</span>
            Book Appointment
          </Button>
        }
      />

      <section aria-label="Your visit summary" className="grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <div className="col-span-2 grid min-w-0 sm:col-span-1">
          <MetricCard compact label="Next Appointment" icon="calendar"
            value={nextAppointment ? formatPreviewAppointment(nextAppointment.startsAt) : "None scheduled"}
            caption={nextAppointment?.service.name ?? "Book an appointment to plan your next visit."} />
        </div>
        <MetricCard compact label="Completed Visits" icon="check-circle" value={visits.length}
          valueSuffix=" visits" caption="Total visits with this business" />
        <div aria-live="polite" aria-atomic="true" className="grid min-w-0">
          <MetricCard compact label="Unread Updates" icon="bell" value={unreadCount}
            caption={unreadCount ? "In your notifications" : "You’re all caught up"} />
        </div>
      </section>

      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <Surface aria-labelledby="customer-upcoming" className="min-w-0 rounded-xl border border-hairline p-0!">
          <div className="border-b border-hairline px-4 py-4 sm:px-6">
            <h2 id="customer-upcoming" className="font-display text-2xl leading-tight">Upcoming Appointments</h2>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
              <Icon name="clock" className="size-4" />
              {manilaTimeLabel}
            </p>
          </div>
          {upcoming.length ? (
            <ul className="divide-y divide-hairline">
              {upcoming.map((booking) => (
                <li key={booking.id} className="space-y-3 px-4 py-4 sm:px-6">
                  <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-ink">{booking.service.name}</h3>
                      <p className="mt-0.5 text-sm text-muted">With {booking.service.specialist}</p>
                    </div>
                    <AppointmentStatusPill status={booking.status} className="rounded-full!" />
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-body">
                    <time dateTime={booking.startsAt} className="inline-flex items-center gap-1.5 font-semibold">
                      <Icon name="calendar" className="size-4 text-glyph" />
                      {formatPreviewAppointment(booking.startsAt)}
                    </time>
                    <span>{booking.service.duration} min · {formatPreviewPrice(booking.service.price)}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button variant="outline" className="px-2.5 sm:px-3" aria-haspopup="dialog" onClick={() => openDialog({ kind: "booking", booking })}>
                      <Icon name="qr-code" className="size-4" />
                      View Details / QR Pass
                    </Button>
                    <Button variant="ghost" className="px-2.5 sm:px-3" aria-haspopup="dialog" onClick={() => openDialog({ kind: "reschedule", booking })}>Reschedule</Button>
                    <Button variant="ghost" className="px-2.5 text-muted sm:px-3" aria-haspopup="dialog" onClick={() => openDialog({ kind: "cancel", booking })}>Cancel</Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState compact title="No upcoming appointments" description="When you book a visit, it will appear here." className="px-4" />
          )}
        </Surface>

        <Surface aria-labelledby="customer-recent" className="min-w-0 rounded-xl border border-hairline p-0!">
          <div className="border-b border-hairline px-4 py-4 sm:px-6">
            <h2 id="customer-recent" className="font-display text-2xl leading-tight">Recent Visits &amp; Quick Rebook</h2>
            <p className="mt-1 text-xs leading-4 text-muted">Revisit a service or pull up a receipt.</p>
          </div>
          <ul className="divide-y divide-hairline">
            {visits.slice(0, 2).map((visit) => (
              <li key={visit.id} className="space-y-3 px-4 py-4 sm:px-6">
                <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
                  <div className="min-w-0">
                    <h3 className="font-semibold text-ink">{visit.service.name}</h3>
                    <p className="mt-0.5 text-sm text-muted">With {visit.service.specialist}</p>
                  </div>
                  <AppointmentStatusPill status="Completed" className="rounded-full!" />
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-body">
                  <time dateTime={visit.startsAt} className="inline-flex items-center gap-1.5 font-semibold">
                    <Icon name="calendar" className="size-4 text-glyph" />
                    {formatPreviewDay(visit.startsAt)}
                  </time>
                  <span>{formatPreviewPrice(visit.service.price)}</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button variant="outline" className="px-3" aria-haspopup="dialog" onClick={() => openDialog({ kind: "book", service: visit.service })}>
                    Book Again
                  </Button>
                  <Button variant="ghost" className="px-3" aria-haspopup="dialog" onClick={() => openDialog({ kind: "receipt", visit })}>
                    <Icon name="document" className="size-4" />
                    View Receipt
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </Surface>
      </div>

      <CustomerBusinessCard />
    </>
  );
}
