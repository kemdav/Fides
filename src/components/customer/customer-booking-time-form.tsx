"use client";

import { useId, useState } from "react";
import type { JSX } from "react";
import { Button } from "@/components/ui/button";
import { DashboardModalBody, DashboardModalFooter } from "@/components/ui/dashboard-modal";
import { SelectField } from "@/components/ui/select-field";
import {
  formatPreviewAppointment, formatPreviewPrice, manilaTimeLabel, previewServices, previewTimeOptions,
} from "./customer-preview-data";
import type { PreviewBooking, PreviewService } from "./customer-preview-data";

export function CustomerBookingTimeForm({ bookings, referenceDay, booking, initialService, dismissLabel, onDismiss, onSave }: {
  bookings: readonly PreviewBooking[];
  referenceDay: string;
  booking?: PreviewBooking;
  initialService?: PreviewService;
  dismissLabel: "Back" | "Close";
  onDismiss: () => void;
  onSave: (booking: PreviewBooking, message: string) => void;
}): JSX.Element {
  const id = useId();
  const [serviceName, setServiceName] = useState<string>(initialService?.name ?? "");
  const [startsAt, setStartsAt] = useState("");
  const service = booking?.service ?? previewServices.find((item) => item.name === serviceName);
  const timeOptions = previewTimeOptions(referenceDay, booking)
    .filter((time) => !bookings.some((item) => item.status !== "Cancelled" && item.startsAt === time));
  const canSave = Boolean(service && timeOptions.includes(startsAt));

  function save(): void {
    if (!service || !canSave) return;
    onSave({
      id: booking?.id ?? crypto.randomUUID(),
      service,
      startsAt,
      status: booking?.status ?? "Pending approval",
    }, booking ? "Appointment rescheduled." : "Appointment request added to your preview.");
  }

  return (
    <>
      <DashboardModalBody>
        <form id={id} className="space-y-4" onSubmit={(event) => { event.preventDefault(); save(); }}>
          {booking ? (
            <dl className="rounded-lg bg-mist px-4 py-3">
              <dt className="text-xs text-muted">Current schedule</dt>
              <dd className="mt-1 text-sm font-semibold">{formatPreviewAppointment(booking.startsAt)}</dd>
              <dd className="mt-0.5 text-sm text-muted">{booking.service.name}</dd>
            </dl>
          ) : (
            <div className="flex flex-col gap-2">
              <label htmlFor={`${id}-service`} className="text-sm font-semibold">Service</label>
              <SelectField id={`${id}-service`} value={serviceName} onChange={setServiceName} placeholder="Choose a service"
                options={previewServices.map((item) => ({ value: item.name, label: item.name, detail: formatPreviewPrice(item.price) }))} floating />
            </div>
          )}
          <div className="flex flex-col gap-2">
            <label htmlFor={`${id}-time`} className="text-sm font-semibold">{booking ? "New appointment time" : "Appointment time"}</label>
            <SelectField id={`${id}-time`} value={startsAt} onChange={setStartsAt} describedBy={`${id}-zone`}
              disabled={timeOptions.length === 0} placeholder={timeOptions.length ? "Choose a sample time" : "No sample times available"}
              options={timeOptions.map((time) => ({ value: time, label: formatPreviewAppointment(time) }))} floating />
            <p id={`${id}-zone`} className="text-xs text-muted">Times are shown in {manilaTimeLabel}.</p>
          </div>
        </form>
      </DashboardModalBody>
      <DashboardModalFooter>
        <Button variant="secondary" onClick={onDismiss}>{dismissLabel}</Button>
        <Button type="submit" form={id} size="dialog" variant="brand" disabled={!canSave}>
          {booking ? "Save schedule" : "Request appointment"}
        </Button>
      </DashboardModalFooter>
    </>
  );
}
