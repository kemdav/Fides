"use client";

import { useId } from "react";
import type { JSX } from "react";
import { AppointmentCheckInCode } from "@/components/merchant/appointments/appointment-check-in-code";
import { AppointmentStatusPill } from "@/components/merchant/appointment-status-pill";
import { Button } from "@/components/ui/button";
import { DashboardModal, DashboardModalBody, DashboardModalFooter, DashboardModalHeader } from "@/components/ui/dashboard-modal";
import { formatTimeManila } from "@/lib/date-utils";
import { useTenant } from "@/providers/tenant-provider";
import { CustomerResponsiveDateTimeText } from "./customer-responsive-date-time";
import { CustomerBookingTimeForm } from "./customer-booking-time-form";
import { CustomerLiveBookingForm } from "./customer-live-booking-form";
import { CustomerLiveRescheduleForm } from "./customer-live-reschedule-form";
import type { CustomerDialog } from "./customer-dashboard-shell";
import type { PublicBookingResultDto } from "@/lib/booking/dtos";
import { formatPreviewPrice, formatPreviewServices, getPreviewBookingEstimate, getPreviewEndTime, manilaTimeLabel } from "./customer-preview-data";
import type { PreviewBooking } from "./customer-preview-data";
import { CustomerReceiptDetails } from "./customer-receipt-details";
import styles from "./customer-receipt.module.css";

const titles: Record<CustomerDialog["kind"], string> = {
  booking: "Appointment Details",
  reschedule: "Reschedule Appointment",
  cancel: "Cancel Booking?",
  receipt: "Receipt Details",
  book: "Book Appointment",
  logout: "Log Out of the Customer Preview?",
};

const descriptions: Partial<Record<CustomerDialog["kind"], string>> = {
  reschedule: "Choose a new time for this appointment.",
  receipt: "Payment details",
};

export function CustomerDialogs({ dialog, referenceDay, bookings, onClose, onOpen, onBookingChange, onBookingRescheduled, onBookingCreated, onLogout }: {
  dialog: CustomerDialog | null;
  referenceDay: string;
  bookings: readonly PreviewBooking[];
  onClose: () => void;
  onOpen: (dialog: CustomerDialog) => void;
  onBookingChange: (booking: PreviewBooking, message: string) => void;
  onBookingRescheduled: (booking: PreviewBooking, message: string) => void;
  onBookingCreated: (
    booking: PublicBookingResultDto,
    serviceNames: string[],
    serviceIds: string[],
    branchId: string | null
  ) => void;
  onLogout: () => void;
}): JSX.Element {
  const id = useId();
  const { businessName } = useTenant();
  const alert = dialog?.kind === "booking" || dialog?.kind === "receipt" ? dialog.alert : undefined;
  const previous = dialog?.kind === "cancel" || dialog?.kind === "reschedule" ? dialog.returnTo : undefined;

  function back(): void {
    if (previous) onOpen(previous);
    else onClose();
  }

  return (
    <DashboardModal open={Boolean(dialog)} onClose={onClose} labelledBy={id} closeOnBackdrop
      className={dialog?.kind === "receipt" ? styles.receiptDialog : undefined}>
      {dialog && (
        <>
          <DashboardModalHeader key={"header-" + dialog.kind} titleId={id} title={alert?.title ?? titles[dialog.kind]} onClose={onClose}
            className={dialog.kind === "receipt" ? "print:hidden" : undefined}
            badge={dialog.kind === "booking" && <AppointmentStatusPill status={dialog.booking.status} />}
            description={alert ? (
              <>
                <p>{alert.description}</p>
                <time dateTime={alert.timestamp} className="mt-0.5 block text-xs">
                  <CustomerResponsiveDateTimeText value={alert.timestamp} includeTime /> · {manilaTimeLabel}
                </time>
              </>
            ) : descriptions[dialog.kind]}
          />

          {dialog.kind === "booking" && (
            <>
              <DashboardModalBody><BookingSummary booking={dialog.booking} /></DashboardModalBody>
              <DashboardModalFooter>
                {dialog.booking.status !== "Cancelled" && (
                  <Button variant="danger" className="order-last w-full sm:order-none sm:mr-auto sm:w-auto"
                    onClick={() => onOpen({ kind: "cancel", booking: dialog.booking, returnTo: dialog })}>
                    Cancel Booking
                  </Button>
                )}
                <Button variant="secondary" onClick={onClose}>Close</Button>
                {dialog.booking.status !== "Cancelled" && (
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
                <CustomerReceiptDetails visit={dialog.visit} />
              </DashboardModalBody>
              <DashboardModalFooter>
                <Button variant="secondary" onClick={onClose}>Close</Button>
                <Button variant="brand" onClick={() => window.print()}>Download Receipt</Button>
              </DashboardModalFooter>
            </>
          )}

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

          {dialog.kind === "logout" && (
            <>
              <DashboardModalBody>
                <p className="text-sm leading-6 text-body">You’ll return to {businessName} and clear your changes to this preview.</p>
              </DashboardModalBody>
              <DashboardModalFooter>
                <Button variant="secondary" onClick={onClose}>Stay here</Button>
                <Button variant="brand" onClick={onLogout}>Log out</Button>
              </DashboardModalFooter>
            </>
          )}
        </>
      )}
    </DashboardModal>
  );
}

function BookingSummary({ booking }: { booking: PreviewBooking }): JSX.Element {
  const estimate = getPreviewBookingEstimate(booking.services, booking.addOns);
  const addOnNames = booking.addOns?.map(({ name }) => name).join(", ");
  const fields = [
    ...(booking.id.startsWith("AP-") ? [{ label: "Booking reference", value: booking.id }] : []),
    { label: booking.services.length === 1 ? "Service" : "Services", value: formatPreviewServices(booking.services) },
    { label: "Specialist", value: booking.specialist },
    ...(booking.branch ? [{ label: "Branch", value: booking.branch }] : []),
    {
      label: "Schedule",
      value: (
        <>
          <time dateTime={booking.startsAt}><CustomerResponsiveDateTimeText value={booking.startsAt} includeTime /></time>
          {booking.branch && ` – ${formatTimeManila(getPreviewEndTime(booking.startsAt, estimate.duration))}`}
        </>
      ),
      detail: manilaTimeLabel,
    },
    { label: "Duration", value: `${estimate.duration} minutes` },
    { label: "Total", value: formatPreviewPrice(estimate.price) },
    ...(addOnNames ? [{ label: "Add-ons", value: addOnNames }] : []),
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
      {booking.status === "Confirmed" && (
        <div className="space-y-2">
          <AppointmentCheckInCode code={"FIDES-PREVIEW-" + booking.id} />
          <p className="text-xs text-muted">Sample QR pass for this preview.</p>
        </div>
      )}
      {booking.status === "Pending approval" && (
        <p className="rounded-lg bg-warn-bg px-4 py-3 text-sm text-warn-fg">
          Your booking is awaiting approval. Your check-in pass will be available once the business confirms it.
        </p>
      )}
    </>
  );
}
