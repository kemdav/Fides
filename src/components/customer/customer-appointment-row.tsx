"use client";

import type { JSX } from "react";
import { Icon } from "@/components/admin/icon";
import { AppointmentStatusPill } from "@/components/merchant/appointment-status-pill";
import { useCustomerDashboard } from "./customer-dashboard-shell";
import { CustomerResponsiveDateTimeText } from "./customer-responsive-date-time";
import { formatPreviewPrice, formatPreviewServices, getPreviewBookingEstimate } from "./customer-preview-data";
import type { PreviewBooking } from "./customer-preview-data";
import { CustomerRowActions } from "./customer-row-actions";

export function CustomerAppointmentRow({ booking }: { booking: PreviewBooking }): JSX.Element {
  const { openDialog } = useCustomerDashboard();
  const confirmed = booking.status === "Confirmed";
  const estimate = getPreviewBookingEstimate(booking.services, booking.addOns);
  const services = formatPreviewServices(booking.services);

  return (
    <li className="@container px-4 py-5 sm:px-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
        <div className="min-w-0 space-y-2">
          <div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 @min-[25rem]:flex-nowrap">
              <h3 className="min-w-0 wrap-anywhere font-semibold text-ink">{services}</h3>
              <AppointmentStatusPill status={booking.status} className="shrink-0 rounded-full!" />
            </div>
            <p className="mt-0.5 wrap-anywhere text-sm text-muted">
              {booking.specialist === "Any available specialist" ? booking.specialist : `With ${booking.specialist}`}
            </p>
          </div>
          <div className="flex flex-wrap items-start gap-x-3 gap-y-1 text-sm text-body">
            <time dateTime={booking.startsAt} className="flex items-start gap-1.5 font-semibold">
              <Icon name="calendar" className="mt-0.5 size-4 text-glyph" />
              <CustomerResponsiveDateTimeText value={booking.startsAt} includeTime />
            </time>
            <span className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap">
              <span>{estimate.duration} min</span>
              <span className="border-l border-line pl-2 font-semibold text-ink tabular-nums">
                {formatPreviewPrice(estimate.price)}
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
            { label: "Reschedule", onClick: () => openDialog({ kind: "reschedule", booking }) },
            { label: "Cancel", tone: "danger", dividerBefore: true, onClick: () => openDialog({ kind: "cancel", booking }) },
          ]}
        />
      </div>
    </li>
  );
}
