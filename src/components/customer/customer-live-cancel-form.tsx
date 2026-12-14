"use client";

import { useId, useState } from "react";
import type { JSX } from "react";
import { cancelCustomerAppointmentAction } from "@/app/actions/customer-appointments";
import { Button } from "@/components/ui/button";
import { DashboardModalBody, DashboardModalFooter } from "@/components/ui/dashboard-modal";
import { inputClasses } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useTenant } from "@/providers/tenant-provider";
import { formatPreviewServices, manilaTimeLabel } from "./customer-preview-data";
import type { PreviewBooking } from "./customer-preview-data";
import { CustomerResponsiveDateTimeText } from "./customer-responsive-date-time";

export function CustomerLiveCancelForm({
  booking,
  onDismiss,
  onCancelled,
}: {
  booking: PreviewBooking;
  onDismiss: () => void;
  onCancelled: (booking: PreviewBooking, message: string) => void;
}): JSX.Element {
  const reasonId = useId();
  const { id: tenantId } = useTenant();
  const [reason, setReason] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleConfirm(): Promise<void> {
    if (isSubmitting || !tenantId || !booking.id) return;

    setIsSubmitting(true);
    setSubmitError(null);
    const trimmedReason = reason.trim();

    try {
      const result = await cancelCustomerAppointmentAction({
        tenantId,
        appointmentId: booking.id,
        reason: trimmedReason.length > 0 ? trimmedReason : undefined,
      });
      if (!result.ok) {
        setSubmitError(result.error);
        return;
      }

      onCancelled(
        { ...booking, status: "Cancelled" },
        result.message ?? "Appointment cancelled."
      );
    } catch {
      setSubmitError("Unable to cancel this appointment. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <DashboardModalBody>
        <p className="rounded-lg bg-danger-bg p-3 text-sm leading-6 text-danger-dark">
          Cancel your appointment for {formatPreviewServices(booking.services)} on{" "}
          <CustomerResponsiveDateTimeText value={booking.startsAt} includeTime /> in {manilaTimeLabel}?
        </p>
        <p className="text-xs text-muted">
          Cancellations are subject to the business&apos;s advance notice policy. If within the cutoff window, please contact the business directly.
        </p>
        <div className="space-y-1.5">
          <label htmlFor={reasonId} className="text-sm font-semibold">
            Reason <span className="font-normal text-muted">(optional)</span>
          </label>
          <textarea
            id={reasonId}
            value={reason}
            maxLength={300}
            disabled={isSubmitting}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Let the business know why you need to cancel"
            className={cn(inputClasses(false, true), "min-h-20 font-normal")}
          />
        </div>
        {submitError && (
          <p role="alert" className="text-sm font-semibold text-danger-dark">
            {submitError}
          </p>
        )}
      </DashboardModalBody>
      <DashboardModalFooter>
        <Button type="button" variant="secondary" disabled={isSubmitting} onClick={onDismiss}>
          Keep booking
        </Button>
        <Button
          type="button"
          variant="danger"
          disabled={isSubmitting}
          onClick={() => { void handleConfirm(); }}
        >
          {isSubmitting ? "Cancelling…" : "Confirm cancellation"}
        </Button>
      </DashboardModalFooter>
    </>
  );
}
