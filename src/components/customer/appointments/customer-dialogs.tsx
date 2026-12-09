"use client";

import Link from "next/link";
import { useId, useState } from "react";
import type { JSX } from "react";
import { StatusPill } from "@/components/admin/primitives";
import { AppointmentCheckInCode } from "@/components/merchant/appointments/appointment-check-in-code";
import { ReviewStars } from "@/components/reviews/review-presentation";
import { useReviews } from "@/components/reviews/reviews-context";
import { Button, buttonClasses } from "@/components/ui/button";
import { DashboardModal, DashboardModalBody, DashboardModalFooter, DashboardModalHeader } from "@/components/ui/dashboard-modal";
import { CustomerResponsiveDateTimeText } from "../customer-responsive-date-time";
import { CustomerReviewAction } from "../customer-review-experience";
import { CustomerBookingTimeForm } from "./customer-booking-time-form";
import {
  bookingEstimate, bookingPayment, cancellationTerms, formatPreviewPrice,
  manilaTimeLabel, previewAddOns, previewBranch, previewPackages, previewServices, statusTones,
} from "./customer-preview-data";
import type { BookingSelection, Cancellation, PreviewBooking } from "./customer-preview-data";
import { toReviewVisit } from "./customer-review-visit";

export type CustomerDialog =
  | { kind: "book"; booking?: PreviewBooking }
  | { kind: "details" | "receipt" | "reschedule" | "cancel"; booking: PreviewBooking };

function dialogTitle(dialog: CustomerDialog): string {
  switch (dialog.kind) {
    case "book": return dialog.booking?.status === "Declined" ? "Choose another schedule" : dialog.booking ? "Book again" : "Book appointment";
    case "reschedule": return "Reschedule appointment";
    case "cancel": return dialog.booking.status === "Pending approval" ? "Cancel request?" : "Cancel appointment?";
    case "receipt": return "Payment receipt";
    case "details": {
      switch (dialog.booking.status) {
        case "Pending approval": return "Request details";
        case "Cancelled": return "Cancellation details";
        case "Declined": return "Request declined";
        default: return "Appointment details";
      }
    }
  }
}

export function CustomerDialogs({ dialog, bookings, today, slug, businessName, onClose, onOpen, onSave, onCancel }: {
  dialog: CustomerDialog | null;
  bookings: readonly PreviewBooking[];
  today: string;
  slug: string;
  businessName: string;
  onClose: () => void;
  onOpen: (dialog: CustomerDialog) => void;
  onSave: (slot: BookingSelection & { startsAt: string }, reschedule?: PreviewBooking) => void;
  onCancel: (booking: PreviewBooking, terms: Pick<Cancellation, "fee" | "refund">) => void;
}): JSX.Element {
  const titleId = useId();

  return (
    <DashboardModal open={Boolean(dialog)} labelledBy={titleId} onClose={onClose}>
      {dialog && (
        <>
          <DashboardModalHeader key={dialog.kind} titleId={titleId} title={dialogTitle(dialog)} onClose={onClose}
            description={dialog.kind === "book" ? `Choose a date and time with ${businessName}.` : `${previewServices[dialog.booking.serviceId].name} · ${dialog.booking.reference}`}
            badge={dialog.kind === "details" && <StatusPill tone={statusTones[dialog.booking.status]}>{dialog.booking.status}</StatusPill>} />
          {(dialog.kind === "book" || dialog.kind === "reschedule") && (
            <CustomerBookingTimeForm key={`${dialog.kind}-${dialog.booking?.reference ?? "new"}`} mode={dialog.kind} booking={dialog.booking}
              today={today} bookings={bookings} onClose={onClose} onSave={(slot) => onSave(slot, dialog.kind === "reschedule" ? dialog.booking : undefined)} />
          )}
          {dialog.kind === "details" && <BookingDetails booking={dialog.booking} slug={slug} onOpen={onOpen} onClose={onClose} />}
          {dialog.kind === "receipt" && <BookingReceipt booking={dialog.booking} businessName={businessName} onClose={onClose} />}
          {dialog.kind === "cancel" && <CancelBooking booking={dialog.booking} onClose={onClose} onCancel={(terms) => onCancel(dialog.booking, terms)} />}
        </>
      )}
    </DashboardModal>
  );
}

function PaymentBreakdown({ booking }: { booking: PreviewBooking }): JSX.Element {
  const service = previewServices[booking.serviceId];
  const packageItem = booking.packageId ? previewPackages[booking.packageId] : undefined;
  const { total } = bookingEstimate(booking, booking.discount);
  const { due } = bookingPayment(booking);
  const items = [
    { name: service.name, price: service.price },
    ...(packageItem ? [packageItem] : []),
    ...booking.addOnIds.map((id) => previewAddOns[id]),
    { name: "Discount", price: -booking.discount },
  ];

  return (
    <dl className="space-y-2 rounded-lg bg-mist p-4 text-sm">
      {items.map(({ name, price }) => (
        <div key={name} className="flex justify-between gap-3"><dt className="text-muted">{name}</dt><dd>{formatPreviewPrice(price || 0)}</dd></div>
      ))}
      <div className="flex justify-between gap-3 border-t border-line pt-2 font-semibold"><dt>Total</dt><dd>{formatPreviewPrice(total)}</dd></div>
      <div className="flex justify-between gap-3"><dt className="text-muted">Deposit paid</dt><dd>{formatPreviewPrice(booking.deposit)}</dd></div>
      {booking.paid > booking.deposit && (
        <div className="flex justify-between gap-3"><dt className="text-muted">Other payments</dt><dd>{formatPreviewPrice(booking.paid - booking.deposit)}</dd></div>
      )}
      <div className="flex justify-between gap-3 font-semibold"><dt>Remaining balance</dt><dd>{formatPreviewPrice(due)}</dd></div>
    </dl>
  );
}

function cancellationDescription({ fee, refund }: Pick<Cancellation, "fee" | "refund">): string {
  if (fee > 0 && refund > 0) return `Your deposit of ${formatPreviewPrice(fee)} is retained. The remaining ${formatPreviewPrice(refund)} will be refunded.`;
  if (fee > 0) return `Your deposit of ${formatPreviewPrice(fee)} is retained because the appointment starts in less than 24 hours.`;
  if (refund > 0) return `A refund of ${formatPreviewPrice(refund)} will be requested. There is no cancellation fee.`;
  return "There is no cancellation fee or payment to refund.";
}

function BookingDetails({ booking, slug, onOpen, onClose }: {
  booking: PreviewBooking;
  slug: string;
  onOpen: (dialog: CustomerDialog) => void;
  onClose: () => void;
}): JSX.Element {
  const packageItem = booking.packageId ? previewPackages[booking.packageId] : undefined;
  const review = useReviews()?.reviews.find((item) => item.appointmentId === booking.reference);
  const { duration } = bookingEstimate(booking);
  const payment = bookingPayment(booking);
  const fields = [
    { label: "Service", value: previewServices[booking.serviceId].name },
    { label: "Package", value: packageItem?.name ?? "None" },
    { label: "Add-ons", value: booking.addOnIds.map((id) => previewAddOns[id].name).join(", ") || "None" },
    { label: "Staff", value: booking.staff ?? "Staff to be assigned" },
    { label: "Schedule", value: <time dateTime={booking.startsAt}>
      <CustomerResponsiveDateTimeText value={booking.startsAt} includeTime /> · {duration} min
      <span className="block text-xs font-normal text-muted">{manilaTimeLabel}</span>
    </time> },
    { label: "Branch", value: <>{previewBranch.name}<span className="block text-xs font-normal text-muted">{previewBranch.address}</span></> },
    { label: "Booking reference", value: booking.reference },
  ];

  return (
    <>
      <DashboardModalBody>
        <dl className="grid grid-cols-2 gap-4 rounded-lg bg-mist p-4">
          {fields.map(({ label, value }) => (
            <div key={label} className="min-w-0">
              <dt className="text-xs text-muted">{label}</dt><dd className="mt-1 wrap-anywhere text-sm font-semibold text-ink">{value}</dd>
            </div>
          ))}
        </dl>

        {booking.status === "Confirmed" && (
          <section aria-label="Check-in pass" className="space-y-2">
            <AppointmentCheckInCode code={`FIDES-PREVIEW-${booking.reference}`} />
            <p className="text-xs text-muted">Sample check-in pass for this preview.</p>
          </section>
        )}
        {booking.status === "Pending approval" && (
          <p className="rounded-lg bg-warn-bg px-4 py-3 text-sm text-warn-fg">Your check-in pass becomes available after the studio confirms your request.</p>
        )}
        {booking.cancellation && (
          <section className="space-y-1 rounded-lg bg-mist p-4 text-sm text-body">
            <h3 className="font-semibold text-ink">{booking.cancellation.reason}</h3>
            <p>{booking.cancellation.fee > 0 ? `${formatPreviewPrice(booking.cancellation.fee)} deposit retained.` : "No cancellation fee."}</p>
            {booking.cancellation.refund > 0 && <p className="font-semibold">{formatPreviewPrice(booking.cancellation.refund)} refund pending</p>}
          </section>
        )}
        {booking.declineReason && (
          <section className="space-y-1 rounded-lg bg-danger-bg p-4 text-sm text-danger-dark">
            <h3 className="font-semibold">Reason for decline</h3>
            <p>{booking.declineReason}</p>
          </section>
        )}

        {booking.status === "Completed" && review && (
          <section aria-label="Your review" className="space-y-2 rounded-lg bg-brand-tint/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Your review</h3>
              <ReviewStars rating={review.rating} />
            </div>
            {review.comment && <p className="whitespace-pre-wrap wrap-anywhere text-sm leading-6 text-body">{review.comment}</p>}
          </section>
        )}

        <section className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold text-ink">Price breakdown</h3>
            <StatusPill tone={payment.tone}>{payment.label}</StatusPill>
          </div>
          <PaymentBreakdown booking={booking} />
        </section>

        <section className="space-y-2">
          <h3 className="font-semibold text-ink">Booking history</h3>
          <ol className="ml-1 space-y-3 border-l border-hairline pl-4 text-sm">
            {booking.updates.map(({ at, message }) => (
              <li key={`${at}-${message}`} className="relative before:absolute before:top-2 before:-left-[1.28rem] before:size-2 before:rounded-full before:bg-burnt">
                <p className="font-semibold text-body">{message}</p>
                <time className="text-xs text-muted" dateTime={at}>
                  <CustomerResponsiveDateTimeText value={at} includeTime />
                </time>
              </li>
            ))}
          </ol>
        </section>

        <section className="space-y-3 border-t border-hairline pt-4 text-sm leading-6 text-body">
          <div><h3 className="font-semibold text-ink">Before you arrive</h3><p>Arrive 10 minutes early. Let the studio know about any allergies or sensitivities.</p></div>
          <div><h3 className="font-semibold text-ink">Cancellation and rescheduling</h3><p>Cancel a confirmed appointment at least 24 hours ahead for a full refund. Within 24 hours, the studio keeps your deposit. Rescheduling is subject to availability and may require approval.</p></div>
        </section>
      </DashboardModalBody>
      <DashboardModalFooter className="max-sm:[&>*]:flex-1">
        <Link href={`/${slug}/contact`} className={buttonClasses({ variant: "outline", size: "dialog", className: "sm:mr-auto" })}>Contact business</Link>
        {booking.status === "Completed" && (
          <>
            <Button variant="outline" size="dialog" onClick={() => onOpen({ kind: "book", booking })}>Book again</Button>
            {booking.receipt && <Button variant="outline" size="dialog" onClick={() => onOpen({ kind: "receipt", booking })}>View receipt</Button>}
            <CustomerReviewAction visit={toReviewVisit(booking)} size="dialog" />
          </>
        )}
        <Button variant="secondary" size="dialog" onClick={onClose}>Close</Button>
      </DashboardModalFooter>
    </>
  );
}

function BookingReceipt({ booking, businessName, onClose }: { booking: PreviewBooking; businessName: string; onClose: () => void }): JSX.Element {
  return (
    <>
      <DashboardModalBody>
        <div className="space-y-1 text-sm text-muted">
          <h3 className="font-semibold text-ink">{businessName} · {booking.receipt?.number}</h3>
          <p>{previewBranch.address}</p>
          <p><time dateTime={booking.startsAt}><CustomerResponsiveDateTimeText value={booking.startsAt} includeTime /></time> · {manilaTimeLabel}</p>
        </div>
        <PaymentBreakdown booking={booking} />
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-3 text-sm">
          <span className="text-muted">Amount paid via {booking.receipt?.method}</span>
          <strong className="text-ink">{formatPreviewPrice(booking.paid)}</strong>
        </div>
      </DashboardModalBody>
      <DashboardModalFooter className="max-sm:[&>*]:flex-1"><Button variant="secondary" size="dialog" onClick={onClose}>Close</Button></DashboardModalFooter>
    </>
  );
}

function CancelBooking({ booking, onClose, onCancel }: {
  booking: PreviewBooking;
  onClose: () => void;
  onCancel: (terms: Pick<Cancellation, "fee" | "refund">) => void;
}): JSX.Element {
  const [openedAt] = useState(() => Date.now());
  const terms = cancellationTerms(booking, openedAt);
  const request = booking.status === "Pending approval";

  return (
    <>
      <DashboardModalBody>
        <div className="rounded-lg bg-mist px-4 py-3 text-sm">
          <p className="font-semibold text-ink">
            <time dateTime={booking.startsAt}><CustomerResponsiveDateTimeText value={booking.startsAt} includeTime /></time>
          </p>
          <p className="mt-0.5 text-muted">{previewBranch.name} · {manilaTimeLabel}</p>
        </div>
        <p className="text-sm leading-6 text-body">{cancellationDescription(terms)} Do you want to cancel this {request ? "request" : "appointment"}?</p>
      </DashboardModalBody>
      <DashboardModalFooter className="max-sm:[&>*]:flex-1">
        <Button variant="secondary" size="dialog" onClick={onClose}>Keep {request ? "request" : "appointment"}</Button>
        <Button variant="danger" size="dialog" onClick={() => onCancel(terms)}>Cancel {request ? "request" : "appointment"}</Button>
      </DashboardModalFooter>
    </>
  );
}
