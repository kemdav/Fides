"use client";

import { useId, useState } from "react";
import type { FormEvent, JSX } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DashboardModalBody, DashboardModalFooter } from "@/components/ui/dashboard-modal";
import { DatePicker } from "@/components/ui/date-picker";
import { SelectField } from "@/components/ui/select-field";
import { formatTimeManila } from "@/lib/date-utils";
import { CustomerResponsiveDateTimeText } from "../customer-responsive-date-time";
import {
  availableBookingTimes, bookingEstimate, formatPreviewPrice, manilaTimeLabel,
  previewAddOns, previewPackages, previewServices, shiftDay,
} from "./customer-preview-data";
import type { AddOnId, BookingSelection, PreviewBooking } from "./customer-preview-data";

type BookingSlot = BookingSelection & { startsAt: string };
const services = ["massage", "facial", "hair"] as const satisfies readonly BookingSelection["serviceId"][];
const addOnIds = ["aroma", "stone", "eye"] as const satisfies readonly AddOnId[];

export function CustomerBookingTimeForm({ mode, booking, bookings, today, onClose, onSave }: {
  mode: "book" | "reschedule";
  booking?: PreviewBooking;
  bookings: readonly PreviewBooking[];
  today: string;
  onClose: () => void;
  onSave: (slot: BookingSlot) => void;
}): JSX.Element {
  const id = useId();
  const [openedAt, setOpenedAt] = useState(() => Date.now());
  const [serviceId, setService] = useState<BookingSelection["serviceId"] | "">(booking?.serviceId ?? "");
  const [packageId, setPackage] = useState<BookingSelection["packageId"] | "">(booking?.packageId ?? "");
  const [addOns, setAddOns] = useState<readonly AddOnId[]>(booking?.addOnIds ?? []);
  const [day, setDay] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [error, setError] = useState("");
  const reschedule = mode === "reschedule" ? booking : undefined;
  const selection = serviceId ? { serviceId, packageId: packageId || undefined, addOnIds: addOns } : undefined;
  const price = selection ? bookingEstimate(selection, reschedule ? reschedule.discount : 0) : undefined;
  const needsApproval = !reschedule || previewServices[reschedule.serviceId].rescheduleRequiresApproval;
  const occupied = reschedule ? bookings.filter(({ reference }) => reference !== reschedule.reference) : bookings;
  const timesFor = (now: number): string[] => selection
    ? availableBookingTimes(day, selection, occupied, now).filter((time) => time !== reschedule?.startsAt)
    : [];
  const times = timesFor(openedAt);

  function save(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const now = new Date().getTime();
    if (!selection || !timesFor(now).includes(startsAt)) {
      setOpenedAt(now);
      setStartsAt("");
      setError("That time has passed or is unavailable. Choose another time.");
      return;
    }
    onSave({ ...selection, startsAt });
  }

  function resetTime(): void {
    setStartsAt("");
    setError("");
  }

  return (
    <>
      <DashboardModalBody>
        <form id={id} className="space-y-4" onSubmit={save}>
          {reschedule ? (
            <dl className="rounded-lg bg-mist px-4 py-3 text-sm">
              <dt className="font-semibold text-muted">Current schedule</dt>
              <dd className="mt-1 font-semibold text-ink">
                <time dateTime={reschedule.startsAt}>
                  <CustomerResponsiveDateTimeText value={reschedule.startsAt} includeTime />
                </time>
              </dd>
            </dl>
          ) : (
            <>
              <div className="space-y-1.5">
                <label htmlFor={`${id}-service`} className="text-sm font-semibold">Service</label>
                <SelectField id={`${id}-service`} value={serviceId} onChange={(value) => {
                  setService(value);
                  setPackage("");
                  resetTime();
                }} placeholder="Choose a service" floating
                  options={services.map((value) => ({ value, label: previewServices[value].name, detail: formatPreviewPrice(previewServices[value].price) }))} />
              </div>
              {serviceId === previewPackages.renewal.serviceId && (
                <div className="space-y-1.5">
                  <label htmlFor={`${id}-package`} className="text-sm font-semibold">Package</label>
                  <SelectField id={`${id}-package`} value={packageId ?? ""} onChange={(value) => { setPackage(value); resetTime(); }} floating
                    options={[
                      { value: "", label: "No package" },
                      { value: "renewal", label: previewPackages.renewal.name, detail: formatPreviewPrice(previewPackages.renewal.price) },
                    ]} />
                </div>
              )}
              {serviceId && (
                <fieldset className="min-w-0">
                  <legend className="mb-2 text-sm font-semibold">Add-ons <span className="text-xs font-normal text-muted">(optional)</span></legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {addOnIds.map((id) => {
                      const addOn = previewAddOns[id];
                      return (
                        <Checkbox key={id} checked={addOns.includes(id)} align="start" onChange={(checked) => {
                          setAddOns((current) => checked ? [...current, id] : current.filter((value) => value !== id));
                          resetTime();
                        }} className="min-h-12 w-full rounded-lg border border-hairline px-3 py-2 hover:bg-mist has-checked:border-burnt has-checked:bg-burnt/5"
                          label={<span className="min-w-0">
                            <span className="block font-semibold">{addOn.name}</span>
                            <span className="block text-xs text-muted">+{addOn.duration} min · {formatPreviewPrice(addOn.price)}</span>
                          </span>}
                        />
                      );
                    })}
                  </div>
                </fieldset>
              )}
            </>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="min-w-0 space-y-1.5">
              <label htmlFor={`${id}-date`} className="text-sm font-semibold">{reschedule ? "New date" : "Appointment date"}</label>
              <DatePicker id={`${id}-date`} min={today} max={shiftDay(today, 30)} value={day} disabled={!selection}
                dateFormat="long" mobileDateFormat="short"
                onChange={(value) => { setDay(value); resetTime(); }} />
            </div>
            <div className="min-w-0 space-y-1.5">
              <label htmlFor={`${id}-time`} className="text-sm font-semibold">{reschedule ? "New time" : "Appointment time"}</label>
              <SelectField id={`${id}-time`} value={startsAt} onChange={(value) => { setStartsAt(value); setError(""); }} floating
                disabled={times.length === 0} invalid={Boolean(error)} describedBy={`${id}-zone`}
                placeholder={day && !times.length ? "No times available" : "Choose a time"}
                options={times.map((value) => ({ value, label: formatTimeManila(value) }))} />
            </div>
          </div>
          <p id={`${id}-zone`} className="text-xs text-muted">{manilaTimeLabel}{day && !times.length ? " · Choose another date." : ""}</p>
          {error && <p role="alert" className="text-sm font-semibold text-danger-dark">{error}</p>}

          {price && (
            <div className="space-y-2 rounded-lg bg-mist px-4 py-3 text-sm">
              <dl aria-live="polite" className="flex flex-wrap items-center justify-between gap-2">
                <div><dt className="text-xs text-muted">Duration</dt><dd className="font-semibold">{price.duration} min</dd></div>
                <div className="text-right"><dt className="text-xs text-muted">{reschedule ? "Unchanged total" : "Current total"}</dt><dd className="font-semibold">{formatPreviewPrice(price.total)}</dd></div>
              </dl>
              <p className="text-body">{reschedule
                ? needsApproval ? "The new schedule will be pending approval. Any payment stays on this booking." : "Your new schedule will be confirmed immediately. Any payment stays on this booking."
                : "Bella Vita Studio will review your request. No payment is collected in this preview."}</p>
            </div>
          )}
        </form>
      </DashboardModalBody>
      <DashboardModalFooter className="max-sm:[&>*]:flex-1">
        <Button variant="secondary" size="dialog" onClick={onClose}>Keep {reschedule ? "current schedule" : "browsing"}</Button>
        <Button variant="brand" size="dialog" type="submit" form={id} disabled={!times.includes(startsAt)}>
          {reschedule ? needsApproval ? "Request reschedule" : "Confirm new schedule" : "Request appointment"}
        </Button>
      </DashboardModalFooter>
    </>
  );
}
