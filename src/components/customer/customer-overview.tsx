"use client";

import type { JSX } from "react";
import { Icon } from "@/components/admin/icon";
import { MetricCard } from "@/components/admin/metric-card";
import { PageHeading, Surface } from "@/components/admin/primitives";
import { AppointmentStatusPill } from "@/components/merchant/appointment-status-pill";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useTenant } from "@/providers/tenant-provider";
import { CustomerAppointmentRow } from "./customer-appointment-row";
import { CustomerBusinessCard } from "./customer-business-card";
import { useCustomerDashboard } from "./customer-dashboard-shell";
import { CustomerRowActions } from "./customer-row-actions";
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

      <section aria-label="Your visit summary" className="grid min-w-0 grid-cols-2 gap-5 md:grid-cols-3">
        <div className="col-span-2 grid min-w-0 md:col-span-1">
          <MetricCard featured label="Next Appointment" icon="calendar"
            value={nextAppointment ? formatPreviewAppointment(nextAppointment.startsAt) : "None scheduled"}
            caption={nextAppointment?.service.name ?? "Book an appointment to plan your next visit."} />
        </div>
        <MetricCard label="Completed Visits" icon="check-circle" value={visits.length}
          valueSuffix=" visits" caption="Total visits with this business" />
        <div aria-live="polite" aria-atomic="true" className="grid min-w-0">
          <MetricCard label="Unread Updates" icon="bell" value={unreadCount}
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
                <CustomerAppointmentRow key={booking.id} booking={booking} />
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
                        <span>{formatPreviewDay(visit.startsAt)}</span>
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
        </Surface>
      </div>

      <CustomerBusinessCard />
    </>
  );
}
