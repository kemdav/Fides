"use client";

import Link from "next/link";
import { useId, useState, useTransition } from "react";
import type { JSX } from "react";
import { cancelBookingAction } from "@/app/actions/customer-appointments";
import { StatusPill } from "@/components/admin/primitives";
import { AppointmentCheckInCode } from "@/components/merchant/appointments/appointment-check-in-code";
import { ReviewStars } from "@/components/reviews/review-presentation";
import { useReviews } from "@/components/reviews/reviews-context";
import { Button, buttonClasses } from "@/components/ui/button";
import { DashboardModal, DashboardModalBody, DashboardModalFooter, DashboardModalHeader } from "@/components/ui/dashboard-modal";
<<<<<<< HEAD
import { CustomerResponsiveDateTimeText } from "../customer-responsive-date-time";
import { CustomerReviewAction } from "../customer-review-experience";
import { CustomerBookingTimeForm } from "./customer-booking-time-form";
import {
  bookingEstimate, bookingPayment, cancellationTerms, formatPreviewPrice,
  manilaTimeLabel, previewAddOns, previewBranch, previewPackages, previewServices, statusTones,
} from "./customer-preview-data";
import type { BookingSelection, Cancellation, PreviewBooking } from "./customer-preview-data";
=======
import {
  BOOKING_STATUS, bookedMinutes, bookingGroupOf, bookingHistory, bookingLongDay, bookingPayment, bookingReference,
  bookingSchedule, bookingTime, bookingTitle, extrasCents, paidCents, paymentMethod, timezoneLabel,
} from "@/features/customer-appointments/model";
import type { CustomerBooking, PortalCatalog } from "@/features/customer-appointments/model";
import { formatPeso } from "@/lib/payments";
import { CustomerReviewAction } from "../customer-review-experience";
import { CustomerBookingTimeForm } from "./customer-booking-time-form";
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577
import { toReviewVisit } from "./customer-review-visit";

export type CustomerDialog =
  | { kind: "book"; booking?: CustomerBooking }
  | { kind: "details" | "receipt" | "reschedule" | "cancel"; booking: CustomerBooking };

function dialogTitle(dialog: CustomerDialog): string {
  switch (dialog.kind) {
    case "book": return dialog.booking?.status === "rejected" ? "Choose another schedule" : dialog.booking ? "Book again" : "Book appointment";
    case "reschedule": return "Reschedule appointment";
    case "cancel": return dialog.booking.status === "pending_approval" ? "Cancel request?" : "Cancel appointment?";
    case "receipt": return "Payment receipt";
    case "details": {
      switch (dialog.booking.status) {
        case "pending_approval": return "Request details";
        case "cancelled": return "Cancellation details";
        case "rejected": return "Request declined";
        default: return "Appointment details";
      }
    }
  }
}

export function CustomerDialogs({ dialog, catalog, slug, businessName, onClose, onOpen, onDone }: {
  dialog: CustomerDialog | null;
  catalog: PortalCatalog | null;
  slug: string;
  businessName: string;
  onClose: () => void;
  onOpen: (dialog: CustomerDialog) => void;
  /** the change is saved. the group is where the booking now belongs */
  onDone: (message: string, group: CustomerBooking["group"]) => void;
}): JSX.Element {
  const titleId = useId();

  return (
    <DashboardModal open={Boolean(dialog)} labelledBy={titleId} onClose={onClose}>
      {dialog && (
        <>
          <DashboardModalHeader key={dialog.kind} titleId={titleId} title={dialogTitle(dialog)} onClose={onClose}
            description={dialog.kind === "book" ? `Choose a date and time with ${businessName}.` : `${bookingTitle(dialog.booking)} · ${dialog.booking.reference}`}
            badge={dialog.kind === "details" && <StatusPill tone={BOOKING_STATUS[dialog.booking.status].tone}>{BOOKING_STATUS[dialog.booking.status].label}</StatusPill>} />
          {(dialog.kind === "book" || dialog.kind === "reschedule") && (
            <CustomerBookingTimeForm key={`${dialog.kind}-${dialog.booking?.id ?? "new"}`} mode={dialog.kind} booking={dialog.booking}
              slug={slug} catalog={catalog} businessName={businessName} onClose={onClose}
              onDone={(message) => onDone(message, "upcoming")} />
          )}
          {dialog.kind === "details" && <BookingDetails booking={dialog.booking} catalog={catalog} slug={slug} onOpen={onOpen} onClose={onClose} />}
          {dialog.kind === "receipt" && <BookingReceipt booking={dialog.booking} businessName={businessName} onClose={onClose} />}
          {dialog.kind === "cancel" && <CancelBooking slug={slug} booking={dialog.booking} onClose={onClose} onDone={(message) => onDone(message, "closed")} />}
        </>
      )}
    </DashboardModal>
  );
}

function PaymentBreakdown({ booking }: { booking: CustomerBooking }): JSX.Element {
  const extras = extrasCents(booking);
  const items = [
    ...booking.lines.map((line) => ({ key: line.serviceId, name: line.name, cents: line.priceCents })),
    ...(extras > 0 ? [{ key: "extras", name: "Add-ons and extras", cents: extras }] : []),
  ];

  return (
    <dl className="space-y-2 rounded-lg bg-mist p-4 text-sm">
      {items.map(({ key, name, cents }) => (
        <div key={key} className="flex justify-between gap-3"><dt className="text-muted">{name}</dt><dd>{formatPeso(cents)}</dd></div>
      ))}
      <div className="flex justify-between gap-3 border-t border-line pt-2 font-semibold"><dt>Total</dt><dd>{formatPeso(booking.totalCents)}</dd></div>
      <div className="flex justify-between gap-3"><dt className="text-muted">Paid</dt><dd>{formatPeso(paidCents(booking))}</dd></div>
      <div className="flex justify-between gap-3 font-semibold"><dt>Remaining balance</dt><dd>{formatPeso(bookingPayment(booking).due)}</dd></div>
    </dl>
  );
}

function BookingDetails({ booking, catalog, slug, onOpen, onClose }: {
  booking: CustomerBooking;
  catalog: PortalCatalog | null;
  slug: string;
  onOpen: (dialog: CustomerDialog) => void;
  onClose: () => void;
}): JSX.Element {
  const review = useReviews()?.reviews.find((item) => item.appointmentId === booking.reference);
  const payment = bookingPayment(booking);
  const extras = extrasCents(booking);
  const rules = catalog?.branches[0]?.bootstrap.rules;
  const fields = [
<<<<<<< HEAD
    { label: "Service", value: previewServices[booking.serviceId].name },
    { label: "Package", value: packageItem?.name ?? "None" },
    { label: "Add-ons", value: booking.addOnIds.map((id) => previewAddOns[id].name).join(", ") || "None" },
    { label: "Staff", value: booking.staff ?? "Staff to be assigned" },
    { label: "Schedule", value: <time dateTime={booking.startsAt}>
      <CustomerResponsiveDateTimeText value={booking.startsAt} includeTime /> · {duration} min
      <span className="block text-xs font-normal text-muted">{manilaTimeLabel}</span>
    </time> },
    { label: "Branch", value: <>{previewBranch.name}<span className="block text-xs font-normal text-muted">{previewBranch.address}</span></> },
=======
    { label: "Service", value: bookingTitle(booking) },
    { label: "Add-ons", value: extras > 0 ? formatPeso(extras) : "None" },
    { label: "Staff", value: booking.staffName ?? "Staff to be assigned" },
    { label: "Schedule", value: <time dateTime={booking.startsAt}>{bookingSchedule(booking)} · {bookedMinutes(booking.startsAt, booking.endsAt)} min<span className="block text-xs font-normal text-muted">{timezoneLabel(booking.timezone)}</span></time> },
    { label: "Branch", value: <>{booking.branchName ?? "Main location"}{booking.address && <span className="block text-xs font-normal text-muted">{booking.address}</span>}</> },
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577
    { label: "Booking reference", value: booking.reference },
    ...(booking.notes ? [{ label: "Special requests", value: booking.notes }] : []),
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

        {booking.status === "confirmed" && bookingGroupOf(booking.status, booking.endsAt, new Date()) === "upcoming" && (
          <section aria-label="Check-in pass" className="space-y-2">
            <AppointmentCheckInCode code={booking.id} />
            <p className="text-xs text-muted">Show this at the front desk. It works for one check-in.</p>
          </section>
        )}
        {booking.status === "pending_approval" && (
          <p className="rounded-lg bg-warn-bg px-4 py-3 text-sm text-warn-fg">Your check-in pass becomes available after the business confirms your request.</p>
        )}
        {booking.status === "cancelled" && (
          <section className="space-y-1 rounded-lg bg-mist p-4 text-sm text-body">
            <h3 className="font-semibold text-ink">Cancelled</h3>
            <p>{booking.cancellationReason || "No reason was recorded."}</p>
            {paidCents(booking) > 0 && <p className="font-semibold">Contact the business about the {formatPeso(paidCents(booking))} you paid.</p>}
          </section>
        )}
        {booking.status === "rejected" && booking.cancellationReason && (
          <section className="space-y-1 rounded-lg bg-danger-bg p-4 text-sm text-danger-dark">
            <h3 className="font-semibold">Reason for decline</h3>
            <p>{booking.cancellationReason}</p>
          </section>
        )}

        {booking.status === "completed" && review && (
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
            {bookingHistory(booking).map(({ at, message }) => (
              <li key={`${at}-${message}`} className="relative before:absolute before:top-2 before:-left-[1.28rem] before:size-2 before:rounded-full before:bg-burnt">
                <p className="font-semibold text-body">{message}</p>
<<<<<<< HEAD
                <time className="text-xs text-muted" dateTime={at}>
                  <CustomerResponsiveDateTimeText value={at} includeTime />
                </time>
=======
                <time className="text-xs text-muted" dateTime={at}>{bookingLongDay(at, booking.timezone)} · {bookingTime(at, booking.timezone)}</time>
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577
              </li>
            ))}
          </ol>
        </section>

        <section className="space-y-3 border-t border-hairline pt-4 text-sm leading-6 text-body">
          <div><h3 className="font-semibold text-ink">Before you arrive</h3><p>Arrive 10 minutes early. Let the business know about any allergies or sensitivities.</p></div>
          <div>
            <h3 className="font-semibold text-ink">Cancellation and rescheduling</h3>
            {rules && <p>Cancel at least {rules.cancellationWindowHours ?? 24} hours ahead and reschedule at least {rules.rescheduleWindowHours ?? 24} hours ahead. New times depend on availability.</p>}
            {rules?.cancellationPolicyNotes && <p>{rules.cancellationPolicyNotes}</p>}
            {booking.notice && <p>{booking.notice}</p>}
          </div>
        </section>
      </DashboardModalBody>
      <DashboardModalFooter className="max-sm:[&>*]:flex-1">
        <Link href={`/${slug}/contact`} className={buttonClasses({ variant: "outline", size: "dialog", className: "sm:mr-auto" })}>Contact business</Link>
        {booking.canReschedule && <Button variant="outline" size="dialog" onClick={() => onOpen({ kind: "reschedule", booking })}>Reschedule</Button>}
        {booking.canCancel && <Button variant="outline" size="dialog" onClick={() => onOpen({ kind: "cancel", booking })}>Cancel booking</Button>}
        {booking.status === "completed" && (
          <>
            <Button variant="outline" size="dialog" onClick={() => onOpen({ kind: "book", booking })}>Book again</Button>
            {booking.payments.length > 0 && <Button variant="outline" size="dialog" onClick={() => onOpen({ kind: "receipt", booking })}>View receipt</Button>}
            <CustomerReviewAction visit={toReviewVisit(booking)} size="dialog" />
          </>
        )}
        <Button variant="secondary" size="dialog" onClick={onClose}>Close</Button>
      </DashboardModalFooter>
    </>
  );
}

function BookingReceipt({ booking, businessName, onClose }: { booking: CustomerBooking; businessName: string; onClose: () => void }): JSX.Element {
  return (
    <>
      <DashboardModalBody>
        <div className="space-y-1 text-sm text-muted">
<<<<<<< HEAD
          <h3 className="font-semibold text-ink">{businessName} · {booking.receipt?.number}</h3>
          <p>{previewBranch.address}</p>
          <p><time dateTime={booking.startsAt}><CustomerResponsiveDateTimeText value={booking.startsAt} includeTime /></time> · {manilaTimeLabel}</p>
=======
          <h3 className="font-semibold text-ink">{businessName}</h3>
          {booking.address && <p>{booking.address}</p>}
          <p>{bookingSchedule(booking)} · {timezoneLabel(booking.timezone)}</p>
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577
        </div>
        <PaymentBreakdown booking={booking} />
        <ul className="space-y-2 border-t border-hairline pt-3 text-sm">
          {booking.payments.map((payment) => (
            <li key={payment.id} className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-muted">RC-{bookingReference(payment.id)} · paid via {paymentMethod(payment.method)}</span>
              <strong className="text-ink">{formatPeso(payment.amountCents)}</strong>
            </li>
          ))}
        </ul>
      </DashboardModalBody>
      <DashboardModalFooter className="max-sm:[&>*]:flex-1"><Button variant="secondary" size="dialog" onClick={onClose}>Close</Button></DashboardModalFooter>
    </>
  );
}

function CancelBooking({ slug, booking, onClose, onDone }: {
  slug: string;
  booking: CustomerBooking;
  onClose: () => void;
  onDone: (message: string) => void;
}): JSX.Element {
  const [error, setError] = useState("");
  const [saving, startSaving] = useTransition();
  const request = booking.status === "pending_approval";
  const paid = paidCents(booking);

  function cancel(): void {
    startSaving(async () => {
      const result = await cancelBookingAction({ slug, appointmentId: booking.id });
      if (result.ok) onDone(result.message ?? "Appointment cancelled.");
      else setError(result.error);
    });
  }

  return (
    <>
      <DashboardModalBody>
        <div className="rounded-lg bg-mist px-4 py-3 text-sm">
<<<<<<< HEAD
          <p className="font-semibold text-ink">
            <time dateTime={booking.startsAt}><CustomerResponsiveDateTimeText value={booking.startsAt} includeTime /></time>
          </p>
          <p className="mt-0.5 text-muted">{previewBranch.name} · {manilaTimeLabel}</p>
=======
          <p className="font-semibold text-ink">{bookingSchedule(booking)}</p>
          <p className="mt-0.5 text-muted">{booking.branchName ? `${booking.branchName} · ` : ""}{timezoneLabel(booking.timezone)}</p>
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577
        </div>
        <p className="text-sm leading-6 text-body">
          {paid > 0 ? `Contact the business about the ${formatPeso(paid)} you paid.` : "There is no payment to refund."}
          {" "}Do you want to cancel this {request ? "request" : "appointment"}?
        </p>
        {error && <p role="alert" className="text-sm font-semibold text-danger-dark">{error}</p>}
      </DashboardModalBody>
      <DashboardModalFooter className="max-sm:[&>*]:flex-1">
        <Button variant="secondary" size="dialog" onClick={onClose}>Keep {request ? "request" : "appointment"}</Button>
        <Button variant="danger" size="dialog" disabled={saving} onClick={cancel}>{saving ? "Cancelling…" : `Cancel ${request ? "request" : "appointment"}`}</Button>
      </DashboardModalFooter>
    </>
  );
}
