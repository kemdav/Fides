"use client";

import { useId, useState, useTransition } from "react";
import type { JSX } from "react";
import { logout } from "@/app/actions/auth";
import { cancelBookingAction } from "@/app/actions/customer-appointments";
import { StatusPill } from "@/components/admin/primitives";
import { AppointmentCheckInCode } from "@/components/merchant/appointments/appointment-check-in-code";
import { Button } from "@/components/ui/button";
import { DashboardModal, DashboardModalBody, DashboardModalFooter, DashboardModalHeader } from "@/components/ui/dashboard-modal";
import {
  BOOKING_STATUS, bookedMinutes, bookingDate, bookingTime, bookingTitle, extrasCents, timezoneLabel,
} from "@/features/customer-appointments/model";
import type { CustomerBooking, PortalCatalog } from "@/features/customer-appointments/model";
import { formatPeso } from "@/lib/payments";
import { useTenant } from "@/providers/tenant-provider";
import { CustomerResponsiveDateTimeText } from "./customer-responsive-date-time";
import { CustomerBookingTimeForm } from "./customer-booking-time-form";
import { CustomerLiveBookingForm } from "./customer-live-booking-form";
import { CustomerLiveRescheduleForm } from "./customer-live-reschedule-form";
import type { CustomerDialog } from "./customer-dashboard-shell";
<<<<<<< HEAD
import type { PublicBookingResultDto } from "@/lib/booking/dtos";
import { formatPreviewPrice, formatPreviewServices, getPreviewBookingEstimate, getPreviewEndTime, manilaTimeLabel } from "./customer-preview-data";
import type { PreviewBooking } from "./customer-preview-data";
=======
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577
import { CustomerReceiptDetails } from "./customer-receipt-details";
import styles from "./customer-receipt.module.css";

const titles: Record<CustomerDialog["kind"], string> = {
  booking: "Appointment Details",
  reschedule: "Reschedule Appointment",
  cancel: "Cancel Booking?",
  receipt: "Receipt Details",
  book: "Book Appointment",
  logout: "Log Out?",
};

const descriptions: Partial<Record<CustomerDialog["kind"], string>> = {
  reschedule: "Choose a new time for this appointment.",
  receipt: "Payment details",
};

<<<<<<< HEAD
export function CustomerDialogs({ dialog, referenceDay, bookings, onClose, onOpen, onBookingChange, onBookingRescheduled, onBookingCreated }: {
=======
export function CustomerDialogs({ dialog, catalog, onClose, onOpen, onDone }: {
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577
  dialog: CustomerDialog | null;
  catalog: PortalCatalog | null;
  onClose: () => void;
  onOpen: (dialog: CustomerDialog) => void;
<<<<<<< HEAD
  onBookingChange: (booking: PreviewBooking, message: string) => void;
  onBookingRescheduled: (booking: PreviewBooking, message: string) => void;
  onBookingCreated: (
    booking: PublicBookingResultDto,
    serviceNames: string[],
    serviceIds: string[],
    branchId: string | null
  ) => void;
=======
  onDone: (message: string) => void;
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577
}): JSX.Element {
  const id = useId();
  const { slug, businessName } = useTenant();
  const previous = dialog?.kind === "cancel" || dialog?.kind === "reschedule" ? dialog.returnTo : undefined;
  const status = dialog?.kind === "booking" ? BOOKING_STATUS[dialog.booking.status] : null;

  function back(): void {
    if (previous) onOpen(previous);
    else onClose();
  }

  return (
    <DashboardModal open={Boolean(dialog)} onClose={onClose} labelledBy={id} closeOnBackdrop
      className={dialog?.kind === "receipt" ? styles.receiptDialog : undefined}>
      {dialog && (
        <>
          <DashboardModalHeader key={"header-" + dialog.kind} titleId={id} title={titles[dialog.kind]} onClose={onClose}
            className={dialog.kind === "receipt" ? "print:hidden" : undefined}
            badge={status && <StatusPill tone={status.tone}>{status.label}</StatusPill>}
            description={descriptions[dialog.kind]}
          />

          {dialog.kind === "booking" && (
            <>
              <DashboardModalBody><BookingSummary booking={dialog.booking} /></DashboardModalBody>
              <DashboardModalFooter>
                {dialog.booking.canCancel && (
                  <Button variant="danger" className="order-last w-full sm:order-none sm:mr-auto sm:w-auto"
                    onClick={() => onOpen({ kind: "cancel", booking: dialog.booking, returnTo: dialog })}>
                    Cancel Booking
                  </Button>
                )}
                <Button variant="secondary" onClick={onClose}>Close</Button>
                {dialog.booking.canReschedule && (
                  <Button variant="secondary" onClick={() => onOpen({ kind: "reschedule", booking: dialog.booking, returnTo: dialog })}>
                    Reschedule
                  </Button>
                )}
              </DashboardModalFooter>
            </>
          )}

          {dialog.kind === "receipt" && (
            <>
              <DashboardModalBody className="print:overflow-visible print:p-0">
                <CustomerReceiptDetails booking={dialog.booking} />
              </DashboardModalBody>
              <DashboardModalFooter>
                <Button variant="secondary" onClick={onClose}>Close</Button>
                <Button variant="brand" onClick={() => window.print()}>Download Receipt</Button>
              </DashboardModalFooter>
            </>
          )}

<<<<<<< HEAD
          {dialog.kind === "book" && (
            <CustomerLiveBookingForm key="book" initialServiceName={dialog.service?.name}
              onDismiss={back} onSuccess={onBookingCreated} />
          )}

          {dialog.kind === "reschedule" && (
            dialog.booking.serviceIds?.length ? (
              <CustomerLiveRescheduleForm key="live-reschedule" booking={dialog.booking}
                dismissLabel={previous ? "Back" : "Close"} onDismiss={back} onRescheduled={onBookingRescheduled} />
            ) : (
              <CustomerBookingTimeForm key="preview-reschedule" referenceDay={referenceDay} bookings={bookings}
                booking={dialog.booking} dismissLabel={previous ? "Back" : "Close"} onDismiss={back} onSave={onBookingChange} />
            )
          )}

          {dialog.kind === "cancel" && (
            <>
              <DashboardModalBody>
                <p className="rounded-lg bg-danger-bg p-3 text-sm leading-6 text-danger-dark">
                  Cancel your appointment for {formatPreviewServices(dialog.booking.services).toLowerCase()} on <CustomerResponsiveDateTimeText value={dialog.booking.startsAt} includeTime />
                  {" "}in {manilaTimeLabel}?
                </p>
              </DashboardModalBody>
              <DashboardModalFooter>
                <Button variant="secondary" onClick={back}>Keep booking</Button>
                <Button variant="danger" onClick={() => onBookingChange({ ...dialog.booking, status: "Cancelled" }, "Appointment cancelled.")}>
                  Confirm cancellation
                </Button>
              </DashboardModalFooter>
            </>
          )}
=======
          {(dialog.kind === "book" || dialog.kind === "reschedule") && (
            <CustomerBookingTimeForm key={dialog.kind} slug={slug} catalog={catalog}
              booking={dialog.kind === "reschedule" ? dialog.booking : undefined}
              initialServiceIds={dialog.kind === "book" ? dialog.serviceIds : undefined}
              dismissLabel={previous ? "Back" : "Close"} onDismiss={back} onDone={onDone} />
          )}

          {dialog.kind === "cancel" && <CancelBooking slug={slug} booking={dialog.booking} onBack={back} onDone={onDone} />}
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577

          {dialog.kind === "logout" && (
            <>
              <DashboardModalBody>
                <p className="text-sm leading-6 text-body">You will need to sign in again to see your bookings with {businessName}.</p>
              </DashboardModalBody>
              <DashboardModalFooter>
                <Button variant="secondary" onClick={onClose}>Stay here</Button>
                <form action={logout} className="flex">
                  <input type="hidden" name="workspace" value={slug} />
                  <Button type="submit" variant="brand">Log out</Button>
                </form>
              </DashboardModalFooter>
            </>
          )}
        </>
      )}
    </DashboardModal>
  );
}

function CancelBooking({ slug, booking, onBack, onDone }: {
  slug: string;
  booking: CustomerBooking;
  onBack: () => void;
  onDone: (message: string) => void;
}): JSX.Element {
  const [error, setError] = useState("");
  const [saving, startSaving] = useTransition();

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
        <p className="rounded-lg bg-danger-bg p-3 text-sm leading-6 text-danger-dark">
          Cancel your appointment for {bookingTitle(booking)} on {bookingDate(booking.startsAt, booking.timezone)} at {bookingTime(booking.startsAt, booking.timezone)}
          {" "}in {timezoneLabel(booking.timezone)}?
        </p>
        {error && <p role="alert" className="text-sm font-semibold text-danger-dark">{error}</p>}
      </DashboardModalBody>
      <DashboardModalFooter>
        <Button variant="secondary" onClick={onBack}>Keep booking</Button>
        <Button variant="danger" disabled={saving} onClick={cancel}>{saving ? "Cancelling…" : "Confirm cancellation"}</Button>
      </DashboardModalFooter>
    </>
  );
}

function BookingSummary({ booking }: { booking: CustomerBooking }): JSX.Element {
  const extras = extrasCents(booking);
  const fields = [
    { label: "Booking reference", value: booking.reference },
    { label: booking.services.length === 1 ? "Service" : "Services", value: bookingTitle(booking) },
    { label: "Specialist", value: booking.staffName ?? "Staff to be assigned" },
    ...(booking.branchName ? [{ label: "Branch", value: booking.branchName }] : []),
    {
      label: "Schedule",
      value: (
<<<<<<< HEAD
        <>
          <time dateTime={booking.startsAt}><CustomerResponsiveDateTimeText value={booking.startsAt} includeTime /></time>
          {booking.branch && ` – ${formatTimeManila(getPreviewEndTime(booking.startsAt, estimate.duration))}`}
        </>
=======
        <time dateTime={booking.startsAt}>
          {bookingDate(booking.startsAt, booking.timezone)} · {bookingTime(booking.startsAt, booking.timezone)} – {bookingTime(booking.endsAt, booking.timezone)}
        </time>
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577
      ),
      detail: timezoneLabel(booking.timezone),
    },
    { label: "Duration", value: `${bookedMinutes(booking.startsAt, booking.endsAt)} minutes` },
    { label: "Total", value: formatPeso(booking.totalCents) },
    ...(extras > 0 ? [{ label: "Add-ons", value: formatPeso(extras) }] : []),
  ];

  return (
    <>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-4 rounded-xl bg-mist p-4 sm:grid-cols-3 sm:gap-x-5">
        {fields.map(({ label, value, detail }) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="mt-1 wrap-anywhere text-sm font-semibold">{value}</dd>
            {detail && <dd className="mt-0.5 text-xs text-muted">{detail}</dd>}
          </div>
        ))}
      </dl>
      {booking.notes && (
        <dl className="rounded-lg bg-mist p-4">
          <dt className="text-xs text-muted">Special requests</dt>
          <dd className="mt-1 wrap-anywhere whitespace-pre-wrap text-sm">{booking.notes}</dd>
        </dl>
      )}
      {booking.status === "confirmed" && booking.group === "upcoming" && (
        <div className="space-y-2">
          <AppointmentCheckInCode code={booking.id} />
          <p className="text-xs text-muted">Show this at the front desk. It works for one check-in.</p>
        </div>
      )}
      {booking.status === "pending_approval" && (
        <p className="rounded-lg bg-warn-bg px-4 py-3 text-sm text-warn-fg">
          Your booking is awaiting approval. Your check-in pass will be available once the business confirms it.
        </p>
      )}
      {booking.notice && <p className="rounded-lg bg-mist px-4 py-3 text-sm leading-6 text-body">{booking.notice}</p>}
    </>
  );
}
