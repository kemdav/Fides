"use client";

import Link from "next/link";
import { useId, useState, useTransition } from "react";
import type { FormEvent, JSX } from "react";
import {
  cancelCustomerAppointmentAction,
  submitCustomerReviewAction,
} from "@/app/actions/customer-appointments";
import { Icon } from "@/components/admin/icon";
import { StatusPill } from "@/components/admin/primitives";
import { AppointmentCheckInCode } from "@/components/merchant/appointments/appointment-check-in-code";
import {
  formatReviewDate,
  reviewRatings,
} from "@/components/reviews/review-data";
import type { ReviewRating } from "@/components/reviews/review-data";
import {
  ReviewStars,
  reviewSentiments,
} from "@/components/reviews/review-presentation";
import { Button, buttonClasses } from "@/components/ui/button";
import {
  DashboardModal,
  DashboardModalBody,
  DashboardModalFooter,
  DashboardModalHeader,
} from "@/components/ui/dashboard-modal";
import { inputClasses } from "@/components/ui/input";
import type {
  CustomerAppointmentDto,
  CustomerAppointmentReviewDto,
  CustomerAppointmentRulesDto,
} from "@/features/customer-appointments/mappers";
import { CUSTOMER_REVIEW_COMMENT_MAX } from "@/features/customer-appointments/schema";
import { formatTimeManila } from "@/lib/date-utils";
import { cn } from "@/lib/utils";
import {
  buildRebookHref,
  formatAppointmentSchedule,
  formatPriceFromCents,
  getPaymentSummary,
  longDayFormat,
  manilaTimeLabel,
  statusTones,
} from "./customer-appointments-format";
import { CustomerBookingTimeForm } from "./customer-booking-time-form";

export type CustomerDialog =
  | { kind: "book" }
  | {
      kind: "details" | "receipt" | "reschedule" | "cancel" | "review";
      booking: CustomerAppointmentDto;
    };

function dialogTitle(dialog: CustomerDialog): string {
  switch (dialog.kind) {
    case "book":
      return "Book appointment";
    case "reschedule":
      return "Reschedule appointment";
    case "cancel":
      return dialog.booking.status === "Pending approval"
        ? "Cancel request?"
        : "Cancel appointment?";
    case "receipt":
      return "Payment receipt";
    case "review":
      return "Leave a Review";
    case "details": {
      switch (dialog.booking.status) {
        case "Pending approval":
          return "Request details";
        case "Cancelled":
          return "Cancellation details";
        case "Declined":
          return "Request declined";
        case "Expired":
          return "Request expired";
        default:
          return "Appointment details";
      }
    }
  }
}

export function CustomerDialogs({
  dialog,
  tenantId,
  rules,
  today,
  slug,
  businessName,
  onClose,
  onOpen,
  onRescheduled,
  onCancelled,
  onReviewed,
}: {
  dialog: CustomerDialog | null;
  tenantId: string;
  rules: CustomerAppointmentRulesDto;
  today: string;
  slug: string;
  businessName: string;
  onClose: () => void;
  onOpen: (dialog: CustomerDialog) => void;
  onRescheduled: (updated: {
    appointmentId: string;
    startsAt: string;
    endsAt: string;
    status: "confirmed" | "pending_approval";
  }) => void;
  onCancelled: (appointmentId: string, reason: string | null) => void;
  onReviewed: (review: CustomerAppointmentReviewDto) => void;
}): JSX.Element {
  const titleId = useId();

  return (
    <DashboardModal
      open={Boolean(dialog)}
      labelledBy={titleId}
      onClose={onClose}
      className={dialog?.kind === "review" ? "max-w-lg!" : undefined}
    >
      {dialog && (
        <>
          <DashboardModalHeader
            key={
              dialog.kind === "book"
                ? "book"
                : `${dialog.kind}-${dialog.booking.id}`
            }
            titleId={titleId}
            title={dialogTitle(dialog)}
            onClose={onClose}
            description={
              dialog.kind === "book"
                ? `Choose a date and time with ${businessName}.`
                : dialog.kind === "review"
                  ? `Share your experience at ${businessName}`
                  : `${dialog.booking.title} · ${dialog.booking.reference}`
            }
            badge={
              dialog.kind === "details" && (
                <StatusPill tone={statusTones[dialog.booking.status]}>
                  {dialog.booking.status}
                </StatusPill>
              )
            }
          />
          {dialog.kind === "book" && (
            <>
              <DashboardModalBody>
                <p className="text-sm leading-6 text-body">
                  Continue to {businessName}&apos;s booking page to choose your
                  service, specialist, and preferred schedule.
                </p>
              </DashboardModalBody>
              <DashboardModalFooter className="max-sm:[&>*]:flex-1">
                <Button variant="secondary" size="dialog" onClick={onClose}>
                  Keep browsing
                </Button>
                <Link
                  href={`/${slug}/book`}
                  className={buttonClasses({ variant: "brand", size: "dialog" })}
                >
                  Continue to booking
                </Link>
              </DashboardModalFooter>
            </>
          )}
          {dialog.kind === "reschedule" && (
            <CustomerBookingTimeForm
              key={`reschedule-${dialog.booking.id}`}
              tenantId={tenantId}
              booking={dialog.booking}
              rules={rules}
              today={today}
              onClose={onClose}
              onRescheduled={onRescheduled}
            />
          )}
          {dialog.kind === "details" && (
            <BookingDetails
              booking={dialog.booking}
              rules={rules}
              slug={slug}
              onOpen={onOpen}
              onClose={onClose}
            />
          )}
          {dialog.kind === "receipt" && (
            <BookingReceipt
              booking={dialog.booking}
              businessName={businessName}
              onClose={onClose}
            />
          )}
          {dialog.kind === "cancel" && (
            <CancelBooking
              key={`cancel-${dialog.booking.id}`}
              tenantId={tenantId}
              booking={dialog.booking}
              rules={rules}
              onClose={onClose}
              onCancelled={onCancelled}
            />
          )}
          {dialog.kind === "review" && (
            <LeaveReviewDialog
              key={`review-${dialog.booking.id}`}
              tenantId={tenantId}
              booking={dialog.booking}
              onClose={onClose}
              onReviewed={onReviewed}
            />
          )}
        </>
      )}
    </DashboardModal>
  );
}

function PaymentBreakdown({
  booking,
}: {
  booking: CustomerAppointmentDto;
}): JSX.Element {
  return (
    <dl className="space-y-2 rounded-lg bg-mist p-4 text-sm">
      {booking.lineItems.length > 0 ? (
        booking.lineItems.map((item) => (
          <div key={item.id} className="flex justify-between gap-3">
            <dt className="text-muted">
              {item.name}
              {item.lineType === "package"
                ? " (Package)"
                : item.lineType === "addon"
                  ? " (Add-on)"
                  : ""}
            </dt>
            <dd>{formatPriceFromCents(item.priceCents)}</dd>
          </div>
        ))
      ) : (
        <div className="flex justify-between gap-3">
          <dt className="text-muted">{booking.title}</dt>
          <dd>{formatPriceFromCents(booking.totalCents)}</dd>
        </div>
      )}
      <div className="flex justify-between gap-3 border-t border-line pt-2 font-semibold">
        <dt>Total</dt>
        <dd>{formatPriceFromCents(booking.totalCents)}</dd>
      </div>
      <div className="flex justify-between gap-3">
        <dt className="text-muted">Paid</dt>
        <dd>{formatPriceFromCents(booking.paidCents)}</dd>
      </div>
      {booking.refundedCents > 0 && (
        <div className="flex justify-between gap-3">
          <dt className="text-muted">Refunded</dt>
          <dd>{formatPriceFromCents(booking.refundedCents)}</dd>
        </div>
      )}
      <div className="flex justify-between gap-3 font-semibold">
        <dt>Remaining balance</dt>
        <dd>{formatPriceFromCents(booking.remainingCents)}</dd>
      </div>
    </dl>
  );
}

function BookingDetails({
  booking,
  rules,
  slug,
  onOpen,
  onClose,
}: {
  booking: CustomerAppointmentDto;
  rules: CustomerAppointmentRulesDto;
  slug: string;
  onOpen: (dialog: CustomerDialog) => void;
  onClose: () => void;
}): JSX.Element {
  const serviceNames = booking.lineItems
    .filter((item) => item.lineType === "service")
    .map((item) => item.name);
  const packageNames = booking.lineItems
    .filter((item) => item.lineType === "package")
    .map((item) => item.name);
  const addOnNames = booking.lineItems
    .filter((item) => item.lineType === "addon")
    .map((item) => item.name);

  const payment = getPaymentSummary(booking);
  const fields = [
    {
      label: "Service",
      value: serviceNames.length > 0 ? serviceNames.join(", ") : "None",
    },
    {
      label: "Package",
      value: packageNames.length > 0 ? packageNames.join(", ") : "None",
    },
    {
      label: "Add-ons",
      value: addOnNames.length > 0 ? addOnNames.join(", ") : "None",
    },
    {
      label: "Staff",
      value: booking.staffName ?? "Staff to be assigned",
    },
    {
      label: "Schedule",
      value: (
        <time dateTime={booking.startsAt}>
          {formatAppointmentSchedule(booking)} · {booking.durationMinutes} min
          <span className="block text-xs font-normal text-muted">
            {manilaTimeLabel}
          </span>
        </time>
      ),
    },
    {
      label: "Branch",
      value: (
        <>
          {booking.branchName}
          {booking.branchAddress && (
            <span className="block text-xs font-normal text-muted">
              {booking.branchAddress}
            </span>
          )}
        </>
      ),
    },
    { label: "Booking reference", value: booking.reference },
  ];

  const cancelWindowText =
    rules.cancellationWindowHours > 0
      ? `Cancel at least ${rules.cancellationWindowHours} ${rules.cancellationWindowHours === 1 ? "hour" : "hours"} ahead.`
      : "Cancel online before the appointment starts.";
  const rescheduleWindowText =
    rules.rescheduleWindowHours > 0
      ? `Reschedule at least ${rules.rescheduleWindowHours} ${rules.rescheduleWindowHours === 1 ? "hour" : "hours"} ahead, subject to availability.`
      : "Reschedule online before the appointment starts, subject to availability.";

  return (
    <>
      <DashboardModalBody>
        <dl className="grid grid-cols-2 gap-4 rounded-lg bg-mist p-4">
          {fields.map(({ label, value }) => (
            <div key={label} className="min-w-0">
              <dt className="text-xs text-muted">{label}</dt>
              <dd className="mt-1 wrap-anywhere text-sm font-semibold text-ink">
                {value}
              </dd>
            </div>
          ))}
        </dl>

        {booking.status === "Confirmed" && (
          <section aria-label="Check-in pass" className="space-y-2">
            <AppointmentCheckInCode code={booking.checkInCode} />
            <p className="text-xs text-muted">
              Present this QR code at reception when you arrive.
            </p>
          </section>
        )}
        {booking.status === "Pending approval" && (
          <p className="rounded-lg bg-warn-bg px-4 py-3 text-sm text-warn-fg">
            Your check-in pass becomes available after the studio confirms your
            request.
          </p>
        )}
        {booking.status === "Cancelled" && (
          <section className="space-y-1 rounded-lg bg-mist p-4 text-sm text-body">
            <h3 className="font-semibold text-ink">
              {booking.cancellationReason ?? "Appointment cancelled"}
            </h3>
            {booking.cancelledAt && (
              <p className="text-xs text-muted">
                Cancelled on{" "}
                {longDayFormat.format(new Date(booking.cancelledAt))} ·{" "}
                {formatTimeManila(booking.cancelledAt)}
              </p>
            )}
          </section>
        )}

        {booking.status === "Completed" && booking.review && (
          <section
            aria-label="Your review"
            className="space-y-2 rounded-lg bg-brand-tint/40 p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Your review</h3>
              <ReviewStars rating={booking.review.rating} />
            </div>
            {booking.review.comment && (
              <p className="whitespace-pre-wrap wrap-anywhere text-sm leading-6 text-body">
                {booking.review.comment}
              </p>
            )}
            <p className="text-xs text-muted">
              {booking.review.status === "published"
                ? "Published on storefront"
                : booking.review.status === "hidden"
                  ? "Hidden by studio"
                  : "Pending studio moderation"}
            </p>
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
            {booking.updates.map(({ id, at, message }) => (
              <li
                key={id}
                className="relative before:absolute before:top-2 before:-left-[1.28rem] before:size-2 before:rounded-full before:bg-burnt"
              >
                <p className="font-semibold text-body">{message}</p>
                <time className="text-xs text-muted" dateTime={at}>
                  {longDayFormat.format(new Date(at))} · {formatTimeManila(at)}
                </time>
              </li>
            ))}
          </ol>
        </section>

        <section className="space-y-3 border-t border-hairline pt-4 text-sm leading-6 text-body">
          <div>
            <h3 className="font-semibold text-ink">Before you arrive</h3>
            <p>
              Arrive 10 minutes early. Let the studio know about any allergies
              or sensitivities.
            </p>
          </div>
          <div>
            <h3 className="font-semibold text-ink">
              Cancellation and rescheduling
            </h3>
            <p>
              {cancelWindowText} {rescheduleWindowText}
              {rules.cancellationPolicyNotes
                ? ` ${rules.cancellationPolicyNotes}`
                : ""}
            </p>
          </div>
        </section>
      </DashboardModalBody>
      <DashboardModalFooter className="max-sm:[&>*]:flex-1">
        <Link
          href={`/${slug}/contact`}
          className={buttonClasses({
            variant: "outline",
            size: "dialog",
            className: "sm:mr-auto",
          })}
        >
          Contact business
        </Link>
        {booking.status === "Completed" && (
          <>
            <Link
              href={buildRebookHref(slug, booking)}
              className={buttonClasses({ variant: "outline", size: "dialog" })}
            >
              Book again
            </Link>
            {booking.receipt && (
              <Button
                variant="outline"
                size="dialog"
                onClick={() => onOpen({ kind: "receipt", booking })}
              >
                View receipt
              </Button>
            )}
            {!booking.review && (
              <Button
                variant="brand"
                size="dialog"
                onClick={() => onOpen({ kind: "review", booking })}
              >
                Leave a Review
              </Button>
            )}
          </>
        )}
        <Button variant="secondary" size="dialog" onClick={onClose}>
          Close
        </Button>
      </DashboardModalFooter>
    </>
  );
}

function BookingReceipt({
  booking,
  businessName,
  onClose,
}: {
  booking: CustomerAppointmentDto;
  businessName: string;
  onClose: () => void;
}): JSX.Element {
  return (
    <>
      <DashboardModalBody>
        <div className="space-y-1 text-sm text-muted">
          <h3 className="font-semibold text-ink">
            {businessName} · {booking.receipt?.number}
          </h3>
          <p>{booking.branchAddress ?? booking.branchName}</p>
          <p>
            {formatAppointmentSchedule(booking)} · {manilaTimeLabel}
          </p>
        </div>
        <PaymentBreakdown booking={booking} />
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-3 text-sm">
          <span className="text-muted">
            Amount paid via {booking.receipt?.method}
          </span>
          <strong className="text-ink">
            {formatPriceFromCents(booking.paidCents)}
          </strong>
        </div>
      </DashboardModalBody>
      <DashboardModalFooter className="max-sm:[&>*]:flex-1">
        <Button variant="secondary" size="dialog" onClick={onClose}>
          Close
        </Button>
      </DashboardModalFooter>
    </>
  );
}

function CancelBooking({
  tenantId,
  booking,
  rules,
  onClose,
  onCancelled,
}: {
  tenantId: string;
  booking: CustomerAppointmentDto;
  rules: CustomerAppointmentRulesDto;
  onClose: () => void;
  onCancelled: (appointmentId: string, reason: string | null) => void;
}): JSX.Element {
  const reasonId = useId();
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();
  const request = booking.status === "Pending approval";

  function handleConfirm(): void {
    if (isPending) return;
    setError("");
    const trimmedReason = reason.trim();

    startTransition(async () => {
      const result = await cancelCustomerAppointmentAction({
        tenantId,
        appointmentId: booking.id,
        reason: trimmedReason.length > 0 ? trimmedReason : undefined,
      });

      if (!result.ok) {
        setError(result.error);
        return;
      }

      onCancelled(
        booking.id,
        trimmedReason.length > 0 ? trimmedReason : "Cancelled by customer"
      );
    });
  }

  return (
    <>
      <DashboardModalBody>
        <div className="rounded-lg bg-mist px-4 py-3 text-sm">
          <p className="font-semibold text-ink">
            {formatAppointmentSchedule(booking)}
          </p>
          <p className="mt-0.5 text-muted">
            {booking.branchName} · {manilaTimeLabel}
          </p>
        </div>
        <p className="text-sm leading-6 text-body">
          {rules.cancellationWindowHours > 0
            ? `Online cancellations are permitted at least ${rules.cancellationWindowHours} ${rules.cancellationWindowHours === 1 ? "hour" : "hours"} before the appointment.`
            : "You can cancel this booking online before it begins."}{" "}
          {rules.cancellationPolicyNotes
            ? `${rules.cancellationPolicyNotes} `
            : ""}
          Do you want to cancel this {request ? "request" : "appointment"}?
        </p>
        <div className="space-y-1.5">
          <label htmlFor={reasonId} className="text-sm font-semibold">
            Reason <span className="font-normal text-muted">(optional)</span>
          </label>
          <textarea
            id={reasonId}
            value={reason}
            maxLength={300}
            disabled={isPending}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Let the studio know why you need to cancel"
            className={cn(inputClasses(false, true), "min-h-20 font-normal")}
          />
        </div>
        {error && (
          <p role="alert" className="text-sm font-semibold text-danger-dark">
            {error}
          </p>
        )}
      </DashboardModalBody>
      <DashboardModalFooter className="max-sm:[&>*]:flex-1">
        <Button
          variant="secondary"
          size="dialog"
          disabled={isPending}
          onClick={onClose}
        >
          Keep {request ? "request" : "appointment"}
        </Button>
        <Button
          variant="danger"
          size="dialog"
          disabled={isPending}
          onClick={handleConfirm}
        >
          {isPending
            ? "Cancelling..."
            : `Cancel ${request ? "request" : "appointment"}`}
        </Button>
      </DashboardModalFooter>
    </>
  );
}

function LeaveReviewDialog({
  tenantId,
  booking,
  onClose,
  onReviewed,
}: {
  tenantId: string;
  booking: CustomerAppointmentDto;
  onClose: () => void;
  onReviewed: (review: CustomerAppointmentReviewDto) => void;
}): JSX.Element {
  const formId = useId();
  const commentId = useId();
  const [rating, setRating] = useState<ReviewRating | null>(null);
  const [hovered, setHovered] = useState<ReviewRating | null>(null);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  const shownRating = hovered ?? rating;

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!rating || isPending) return;
    setError("");

    startTransition(async () => {
      const result = await submitCustomerReviewAction({
        tenantId,
        appointmentId: booking.id,
        rating,
        comment: comment.trim(),
      });

      if (!result.ok) {
        setError(result.error);
        return;
      }

      onReviewed(result.value);
    });
  }

  return (
    <>
      <DashboardModalBody>
        <form id={formId} className="space-y-4" onSubmit={submit}>
          <div className="flex items-center gap-3 rounded-xl border border-burnt/15 bg-brand-tint/50 px-3 py-2.5 text-sm">
            <Icon name="calendar" className="size-5 shrink-0 text-burnt" />
            <div className="min-w-0">
              <p className="wrap-anywhere font-semibold">{booking.title}</p>
              <p className="wrap-anywhere text-muted">
                {booking.staffName ?? "Specialist"} ·{" "}
                <time dateTime={booking.startsAt}>
                  {formatReviewDate(booking.startsAt)}
                </time>
              </p>
            </div>
          </div>

          <div>
            <p className="text-sm font-semibold">How was your visit?</p>
            <div className="mt-1 flex flex-wrap items-center gap-x-3">
              <div
                role="group"
                aria-label="Star rating"
                className="flex flex-wrap gap-0.5"
                onPointerLeave={() => setHovered(null)}
              >
                {reviewRatings.map((value) => {
                  const filled = value <= (shownRating ?? 0);
                  return (
                    <Button
                      key={value}
                      variant="ghost"
                      size="xs"
                      disabled={isPending}
                      className={cn(
                        "size-11 p-0! text-[26px]! leading-none! hover:bg-brand-tint",
                        filled ? "text-burnt!" : "text-glyph!"
                      )}
                      aria-label={`${value} ${value === 1 ? "star" : "stars"} · ${reviewSentiments[value]}`}
                      aria-pressed={rating === value}
                      onPointerEnter={(event) => {
                        if (event.pointerType !== "touch") setHovered(value);
                      }}
                      onClick={() => setRating(value)}
                    >
                      <span aria-hidden="true">{filled ? "★" : "☆"}</span>
                    </Button>
                  );
                })}
              </div>
              <span className="text-sm font-semibold text-burnt">
                {shownRating
                  ? reviewSentiments[shownRating]
                  : "Select a rating"}
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-x-2 text-sm">
              <label className="font-semibold" htmlFor={commentId}>
                Written review{" "}
                <span className="font-normal text-muted">(optional)</span>
              </label>
              <span
                id={`${commentId}-count`}
                className="text-xs text-muted tabular-nums"
              >
                {comment.length}/{CUSTOMER_REVIEW_COMMENT_MAX}
              </span>
            </div>
            <textarea
              id={commentId}
              aria-describedby={`${commentId}-count`}
              value={comment}
              disabled={isPending}
              maxLength={CUSTOMER_REVIEW_COMMENT_MAX}
              onChange={(event) => setComment(event.target.value)}
              placeholder="What stood out about your visit?"
              className={cn(inputClasses(false, true), "min-h-28 font-normal")}
            />
          </div>

          {error && (
            <p role="alert" className="text-sm font-semibold text-danger-dark">
              {error}
            </p>
          )}
        </form>
      </DashboardModalBody>
      <DashboardModalFooter>
        <Button
          variant="secondary"
          size="dialog"
          disabled={isPending}
          onClick={onClose}
        >
          Cancel
        </Button>
        <Button
          variant="brand"
          size="dialog"
          type="submit"
          form={formId}
          disabled={rating === null || isPending}
        >
          {isPending ? "Submitting..." : "Submit Review"}
        </Button>
      </DashboardModalFooter>
    </>
  );
}
