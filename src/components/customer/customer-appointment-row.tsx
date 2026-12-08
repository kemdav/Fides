"use client";

import type { JSX } from "react";
import { Icon } from "@/components/admin/icon";
import { StatusPill } from "@/components/admin/primitives";
import { useCustomerDashboard } from "./customer-dashboard-shell";
<<<<<<< HEAD
import { CustomerResponsiveDateTimeText } from "./customer-responsive-date-time";
import { formatPreviewPrice, formatPreviewServices, getPreviewBookingEstimate } from "./customer-preview-data";
import type { PreviewBooking } from "./customer-preview-data";
=======
import { BOOKING_STATUS, bookedMinutes, bookingDate, bookingTime, bookingTitle } from "@/features/customer-appointments/model";
import type { CustomerBooking } from "@/features/customer-appointments/model";
import { formatPeso } from "@/lib/payments";
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577
import { CustomerRowActions } from "./customer-row-actions";

export function CustomerAppointmentRow({ booking }: { booking: CustomerBooking }): JSX.Element {
  const { openDialog } = useCustomerDashboard();
  const confirmed = booking.status === "confirmed";
  const status = BOOKING_STATUS[booking.status];
  const services = bookingTitle(booking);

  return (
    <li className="@container px-4 py-5 sm:px-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
        <div className="min-w-0 space-y-2">
          <div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 @min-[25rem]:flex-nowrap">
              <h3 className="min-w-0 wrap-anywhere font-semibold text-ink">{services}</h3>
              <StatusPill tone={status.tone} className="shrink-0 rounded-full!">{status.label}</StatusPill>
            </div>
            <p className="mt-0.5 wrap-anywhere text-sm text-muted">
              {booking.staffName ? `With ${booking.staffName}` : "Staff to be assigned"}
            </p>
          </div>
          <div className="flex flex-wrap items-start gap-x-3 gap-y-1 text-sm text-body">
            <time dateTime={booking.startsAt} className="flex items-start gap-1.5 font-semibold">
              <Icon name="calendar" className="mt-0.5 size-4 text-glyph" />
<<<<<<< HEAD
              <CustomerResponsiveDateTimeText value={booking.startsAt} includeTime />
=======
              <span>{bookingDate(booking.startsAt, booking.timezone)} · {bookingTime(booking.startsAt, booking.timezone)}</span>
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577
            </time>
            <span className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap">
              <span>{bookedMinutes(booking.startsAt, booking.endsAt)} min</span>
              <span className="border-l border-line pl-2 font-semibold text-ink tabular-nums">
                {formatPeso(booking.totalCents)}
              </span>
            </span>
          </div>
        </div>
        <CustomerRowActions
          primary={{
            label: confirmed ? "View Pass" : "View Details",
            variant: confirmed ? "brand" : "outline",
            icon: confirmed ? "qr-code" : undefined,
            onClick: () => openDialog({ kind: "booking", booking }),
          }}
          menuLabel={`More actions for ${services}`}
          items={[
            ...(booking.canReschedule ? [{ label: "Reschedule", onClick: () => openDialog({ kind: "reschedule", booking }) }] : []),
            ...(booking.canCancel
              ? [{ label: "Cancel", tone: "danger" as const, dividerBefore: booking.canReschedule, onClick: () => openDialog({ kind: "cancel", booking }) }]
              : []),
          ]}
        />
      </div>
    </li>
  );
}
