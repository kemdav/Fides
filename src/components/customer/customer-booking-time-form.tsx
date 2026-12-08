"use client";

import { useId, useState } from "react";
import type { JSX } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DashboardModalBody, DashboardModalFooter } from "@/components/ui/dashboard-modal";
import { DatePicker } from "@/components/ui/date-picker";
import { SelectField } from "@/components/ui/select-field";
import { formatTimeManila, getManilaDateKey } from "@/lib/date-utils";
import { useTenant } from "@/providers/tenant-provider";
import {
  formatPreviewAppointment, formatPreviewPrice, formatPreviewServices, getPreviewBookingDays, getPreviewBookingEstimate, isPreviewTimeAvailable,
  manilaTimeLabel, previewAddOns, previewServices, previewTimeOptions,
} from "./customer-preview-data";
import type { PreviewAddOn, PreviewBooking, PreviewService } from "./customer-preview-data";
import { getCatalogSlots } from "./customer-service-catalog";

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
  const tenant = useTenant();
  const bookingDays = booking ? [] : getPreviewBookingDays(referenceDay, bookings, tenant);
  const [serviceName, setServiceName] = useState<string>(initialService?.name ?? "");
  const [addOns, setAddOns] = useState<PreviewAddOn[]>([]);
  const [preferredDay, setPreferredDay] = useState(bookingDays[0]?.day ?? "");
  const [startsAt, setStartsAt] = useState("");
  const service = previewServices.find((item) => item.name === serviceName)
    ?? (initialService?.name === serviceName ? initialService : undefined);
  const availableServices = initialService && !previewServices.some((item) => item.name === initialService.name)
    ? [initialService, ...previewServices]
    : previewServices;
  const services = booking?.services ?? (service ? [service] : []);
  const estimate = services.length ? getPreviewBookingEstimate(services, booking?.addOns ?? addOns) : null;
  const now = new Date();
  const duration = estimate?.duration ?? 0;
  const timeOptions = booking
    ? previewTimeOptions(referenceDay, booking)
    : bookingDays.find(({ day }) => day === preferredDay)?.slots ?? [];
  const availableTimes = booking?.branch
    ? timeOptions.flatMap((time) => getCatalogSlots(getManilaDateKey(time), duration, bookings, now, booking.id)
        .filter((slot) => slot.available).map((slot) => slot.startsAt))
    : timeOptions.filter((time) => isPreviewTimeAvailable(time, duration, bookings, now, booking?.id));
  const canSave = Boolean(estimate && availableTimes.includes(startsAt));

  function save(): void {
    if (!canSave) return;
    if (booking) {
      onSave({ ...booking, startsAt }, "Appointment rescheduled.");
      return;
    }

    if (!service) return;
    onSave({
      id: crypto.randomUUID(),
      services: [service],
      specialist: service.specialist,
      addOns,
      startsAt,
      status: "Pending approval",
    }, "Appointment request added to your preview.");
  }

  function changeDate(day: string): void {
    if (day === preferredDay) return;
    setPreferredDay(day);
    setStartsAt("");
  }

  return (
    <>
      <DashboardModalBody>
        <form id={id} className="space-y-4" onSubmit={(event) => { event.preventDefault(); save(); }}>
          {booking ? (
            <dl className="rounded-lg bg-mist px-4 py-3">
              <dt className="text-xs text-muted">Current schedule</dt>
              <dd className="mt-1 text-sm font-semibold">{formatPreviewAppointment(booking.startsAt)}</dd>
              <dd className="mt-0.5 text-sm text-muted">{formatPreviewServices(booking.services)}</dd>
            </dl>
          ) : (
            <>
              <div className="flex flex-col gap-2">
                <label htmlFor={`${id}-service`} className="text-sm font-semibold">Service</label>
                <SelectField id={`${id}-service`} value={serviceName} onChange={setServiceName} placeholder="Choose a service"
                  options={availableServices.map((item) => ({ value: item.name, label: item.name, detail: formatPreviewPrice(item.price) }))} floating />
              </div>
              <fieldset className="min-w-0">
                <legend className="mb-2 text-sm font-semibold">
                  Additional Services / Add-Ons <span className="ml-1 text-xs font-normal text-muted">Optional</span>
                </legend>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {previewAddOns.map((addOn) => (
                    <Checkbox key={addOn.name} checked={addOns.includes(addOn)} align="start"
                      onChange={(checked) => setAddOns((current) => checked
                        ? [...current, addOn]
                        : current.filter((item) => item !== addOn))}
                      className="min-h-14 w-full rounded-lg border border-hairline px-3 py-2 transition-colors hover:bg-mist has-checked:border-burnt has-checked:bg-burnt/5"
                      label={
                        <span className="min-w-0">
                          <span className="block wrap-anywhere font-semibold">{addOn.name}</span>
                          <span className="block text-xs text-muted">+{addOn.duration} min · {formatPreviewPrice(addOn.price)}</span>
                        </span>
                      } />
                  ))}
                </div>
              </fieldset>
            </>
          )}
          <div className="space-y-2">
            <div className={booking ? undefined : "grid grid-cols-1 gap-4 sm:grid-cols-2"}>
              {!booking && (
                <div className="flex min-w-0 flex-col gap-2">
                  <label htmlFor={`${id}-date`} className="text-sm font-semibold">Preferred Date</label>
                  <DatePicker id={`${id}-date`} value={preferredDay} onChange={changeDate} ariaLabel="Choose preferred date"
                    min={bookingDays[0]?.day} max={bookingDays.at(-1)?.day}
                    isDateDisabled={(day) => !bookingDays.some((option) => option.day === day)}
                    disabled={bookingDays.length === 0} placeholder={bookingDays.length ? "Choose a date" : "No sample dates available"}
                  />
                </div>
              )}
              <div className="flex min-w-0 flex-col gap-2">
                <label htmlFor={`${id}-time`} className="text-sm font-semibold">{booking ? "New appointment time" : "Preferred Time"}</label>
                <SelectField id={`${id}-time`} value={startsAt} onChange={setStartsAt} describedBy={`${id}-zone`}
                  disabled={availableTimes.length === 0} placeholder={availableTimes.length ? "Choose a sample time" : "No sample times available"}
                  options={availableTimes.map((time) => ({ value: time, label: booking ? formatPreviewAppointment(time) : formatTimeManila(time) }))} floating />
              </div>
            </div>
            <p id={`${id}-zone`} className="text-xs text-muted">Times are shown in {manilaTimeLabel}.</p>
          </div>
        </form>
      </DashboardModalBody>
      {!booking && (
        <div className="shrink-0 px-4 sm:px-6">
          <dl aria-live="polite" aria-atomic="true" className="grid grid-cols-2 gap-3 rounded-lg bg-mist px-4 py-3 text-sm">
            <div>
              <dt className="text-xs text-muted">Estimated duration</dt>
              <dd className="mt-0.5 font-semibold tabular-nums">{estimate ? `${estimate.duration} min` : "—"}</dd>
            </div>
            <div className="text-right">
              <dt className="text-xs text-muted">Total price</dt>
              <dd className="mt-0.5 font-semibold tabular-nums">{estimate ? formatPreviewPrice(estimate.price) : "—"}</dd>
            </div>
          </dl>
        </div>
      )}
      <DashboardModalFooter>
        <Button variant="secondary" onClick={onDismiss}>{dismissLabel}</Button>
        <Button type="submit" form={id} size="dialog" variant="brand" disabled={!canSave}>
          {booking ? "Save schedule" : "Request appointment"}
        </Button>
      </DashboardModalFooter>
    </>
  );
}
