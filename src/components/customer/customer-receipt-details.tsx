import type { JSX } from "react";
import { bookingDate, bookingReference, bookingTime, extrasCents, paidCents, paymentMethod, timezoneLabel } from "@/features/customer-appointments/model";
import type { CustomerBooking } from "@/features/customer-appointments/model";
import { formatPeso } from "@/lib/payments";
import { useTenant } from "@/providers/tenant-provider";
<<<<<<< HEAD
import { formatPreviewPrice, manilaTimeLabel } from "./customer-preview-data";
import { CustomerResponsiveDateTimeText } from "./customer-responsive-date-time";
import type { PreviewVisit } from "./customer-preview-data";
=======
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577

export function CustomerReceiptDetails({ booking }: { booking: CustomerBooking }): JSX.Element {
  const { businessName, address, phone, email, show_contact_details } = useTenant();
  const extras = extrasCents(booking);
  const contactDetails = [
    { label: "address", value: address },
    { label: "phone", value: phone },
    { label: "email", value: email },
  ].filter(({ value }) => value?.trim());

  return (
    <div className="printable-receipt space-y-4 text-sm">
      <div className="space-y-1">
        <p className="hidden font-display text-2xl print:block">Payment Receipt</p>
        <h3 className="wrap-anywhere text-base font-semibold">{businessName}</h3>
        {show_contact_details !== false && contactDetails.length > 0 && (
          <address className="flex flex-wrap gap-x-3 gap-y-1 wrap-anywhere text-muted not-italic">
            {contactDetails.map(({ label, value }) => <span key={label}>{value}</span>)}
          </address>
        )}
      </div>
      <dl className="grid gap-3 rounded-xl bg-mist p-4 sm:grid-cols-2">
        <div>
          <dt className="text-xs text-muted">Booking reference</dt>
          <dd className="mt-1 font-mono font-semibold">{booking.reference}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Date / time</dt>
<<<<<<< HEAD
          <dd className="mt-1 font-semibold">
            <time dateTime={visit.startsAt}><CustomerResponsiveDateTimeText value={visit.startsAt} includeTime /></time>
          </dd>
          <dd className="text-xs text-muted">{manilaTimeLabel}</dd>
        </div>
      </dl>
      <dl className="divide-y divide-hairline rounded-xl border border-hairline px-4">
        <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2.5">
          <dt className="text-muted">Reference number</dt>
          <dd className="wrap-anywhere font-mono font-semibold">{visit.reference}</dd>
        </div>
        <div className="flex justify-between gap-4 py-2.5">
          <dt className="text-muted">Payment method</dt>
          <dd className="font-semibold">{visit.method}</dd>
=======
          <dd className="mt-1 font-semibold"><time dateTime={booking.startsAt}>{bookingDate(booking.startsAt, booking.timezone)} · {bookingTime(booking.startsAt, booking.timezone)}</time></dd>
          <dd className="text-xs text-muted">{timezoneLabel(booking.timezone)}</dd>
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577
        </div>
      </dl>
      {booking.payments.map((payment) => (
        <dl key={payment.id} className="divide-y divide-hairline rounded-xl border border-hairline px-4">
          <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2.5">
            <dt className="text-muted">Receipt number</dt>
            <dd className="font-mono font-semibold">RC-{bookingReference(payment.id)}</dd>
          </div>
          <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2.5">
            <dt className="text-muted">Reference number</dt>
            <dd className="wrap-anywhere font-mono font-semibold">{payment.reference}</dd>
          </div>
          <div className="flex justify-between gap-4 py-2.5">
            <dt className="text-muted">Payment method</dt>
            <dd className="font-semibold">{paymentMethod(payment.method)} · {formatPeso(payment.amountCents)}</dd>
          </div>
        </dl>
      ))}
      <section className="space-y-2 rounded-xl border border-hairline bg-mist p-4">
        <h3 className="font-semibold">Service Breakdown</h3>
        <dl className="space-y-2">
          {booking.lines.map((line) => (
            <div key={line.serviceId} className="flex justify-between gap-4">
              <dt>{line.name} × 1</dt>
              <dd className="shrink-0 tabular-nums">{formatPeso(line.priceCents)}</dd>
            </div>
          ))}
          {extras > 0 && (
            <div className="flex justify-between gap-4">
              <dt>Add-ons and extras</dt>
              <dd className="shrink-0 tabular-nums">{formatPeso(extras)}</dd>
            </div>
          )}
          <div className="flex justify-between gap-4 border-t border-hairline pt-2 font-bold">
            <dt>Total paid</dt>
            <dd className="shrink-0 text-success-deep tabular-nums">{formatPeso(paidCents(booking))}</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
