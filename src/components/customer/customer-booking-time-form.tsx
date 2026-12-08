"use client";

import { useId, useState } from "react";
import type { JSX } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DashboardModalBody, DashboardModalFooter } from "@/components/ui/dashboard-modal";
import { DatePicker } from "@/components/ui/date-picker";
import { inputClasses } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
<<<<<<< HEAD
import { formatTimeManila, getManilaDateKey } from "@/lib/date-utils";
import { useTenant } from "@/providers/tenant-provider";
import { CustomerResponsiveDateTimeText } from "./customer-responsive-date-time";
import {
  formatPreviewAppointment, formatPreviewPrice, formatPreviewServices, getPreviewBookingDays, getPreviewBookingEstimate, isPreviewTimeAvailable,
  manilaTimeLabel, previewAddOns, previewServices, previewTimeOptions,
} from "./customer-preview-data";
import type { PreviewAddOn, PreviewBooking } from "./customer-preview-data";
import { getCatalogSlots } from "./customer-service-catalog";

export function CustomerBookingTimeForm({ bookings, referenceDay, booking, dismissLabel, onDismiss, onSave }: {
  bookings: readonly PreviewBooking[];
  referenceDay: string;
  booking?: PreviewBooking;
=======
import { bookingDate, bookingTime, bookingTitle, timezoneLabel } from "@/features/customer-appointments/model";
import type { CustomerBooking, PortalCatalog } from "@/features/customer-appointments/model";
import { formatPeso } from "@/lib/payments";
import { useNewBooking } from "./use-new-booking";
import { useReschedule } from "./use-open-times";

type FormProps = {
  slug: string;
  catalog: PortalCatalog | null;
  booking?: CustomerBooking;
  initialServiceIds?: readonly string[];
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577
  dismissLabel: "Back" | "Close";
  onDismiss: () => void;
  onDone: (message: string) => void;
};

export function CustomerBookingTimeForm({ slug, catalog, booking, initialServiceIds, dismissLabel, onDismiss, onDone }: FormProps): JSX.Element {
  if (booking) return <RescheduleFields slug={slug} booking={booking} dismissLabel={dismissLabel} onDismiss={onDismiss} onDone={onDone} />;
  if (catalog) {
    return <NewBookingFields slug={slug} catalog={catalog} initialServiceIds={initialServiceIds} dismissLabel={dismissLabel} onDismiss={onDismiss} onDone={onDone} />;
  }
  return (
    <>
      <DashboardModalBody><p className="text-sm text-body">This business is not taking online bookings right now.</p></DashboardModalBody>
      <DashboardModalFooter><Button variant="secondary" onClick={onDismiss}>{dismissLabel}</Button></DashboardModalFooter>
    </>
  );
}

function RescheduleFields({ slug, booking, dismissLabel, onDismiss, onDone }: Pick<FormProps, "slug" | "dismissLabel" | "onDismiss" | "onDone"> & {
  booking: CustomerBooking;
}): JSX.Element {
  const id = useId();
<<<<<<< HEAD
  const tenant = useTenant();
  const bookingDays = booking ? [] : getPreviewBookingDays(referenceDay, bookings, tenant);
  const [serviceName, setServiceName] = useState<string>("");
  const [addOns, setAddOns] = useState<PreviewAddOn[]>([]);
  const [preferredDay, setPreferredDay] = useState(bookingDays[0]?.day ?? "");
=======
  const { open, error, saving, save } = useReschedule(slug, booking, onDone);
  const [day, setDay] = useState("");
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577
  const [startsAt, setStartsAt] = useState("");
  const times = open?.days.find((item) => item.date === day)?.times ?? [];
  const canSave = times.some((time) => time.startsAt === startsAt) && !saving;

  return (
    <>
      <DashboardModalBody>
        <form id={id} className="space-y-4" onSubmit={(event) => { event.preventDefault(); if (canSave) save(startsAt); }}>
          <dl className="rounded-lg bg-mist px-4 py-3">
            <dt className="text-xs text-muted">Current schedule</dt>
            <dd className="mt-1 text-sm font-semibold">{bookingDate(booking.startsAt, booking.timezone)} · {bookingTime(booking.startsAt, booking.timezone)}</dd>
            <dd className="mt-0.5 text-sm text-muted">{bookingTitle(booking)}</dd>
          </dl>
          <div className="space-y-2">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex min-w-0 flex-col gap-2">
                <label htmlFor={`${id}-date`} className="text-sm font-semibold">New appointment date</label>
                <DatePicker id={`${id}-date`} value={day} onChange={(value) => { setDay(value); setStartsAt(""); }} ariaLabel="Choose new date"
                  min={open?.days[0]?.date} max={open?.days.at(-1)?.date}
                  isDateDisabled={(value) => !open?.days.some((item) => item.date === value)}
                  disabled={!open?.days.length} placeholder={open ? (open.days.length ? "Choose a date" : "No dates available") : "Loading…"} />
              </div>
              <div className="flex min-w-0 flex-col gap-2">
                <label htmlFor={`${id}-time`} className="text-sm font-semibold">New appointment time</label>
                <SelectField id={`${id}-time`} value={startsAt} onChange={setStartsAt} describedBy={`${id}-zone`}
                  disabled={times.length === 0} placeholder={times.length ? "Choose a time" : "Choose a date first"}
                  options={times.map((time) => ({ value: time.startsAt, label: time.label }))} floating />
              </div>
            </div>
            <p id={`${id}-zone`} className="text-xs text-muted">Times are shown in {timezoneLabel(booking.timezone)}.</p>
          </div>
          {error && <p role="alert" className="text-sm font-semibold text-danger-dark">{error}</p>}
        </form>
      </DashboardModalBody>
      <DashboardModalFooter>
        <Button variant="secondary" onClick={onDismiss}>{dismissLabel}</Button>
        <Button type="submit" form={id} size="dialog" variant="brand" disabled={!canSave}>{saving ? "Saving…" : "Save schedule"}</Button>
      </DashboardModalFooter>
    </>
  );
}

function NewBookingFields({ slug, catalog, initialServiceIds, dismissLabel, onDismiss, onDone }: Omit<FormProps, "booking" | "catalog"> & {
  catalog: PortalCatalog;
}): JSX.Element | null {
  const id = useId();
  const draft = useNewBooking(slug, catalog, initialServiceIds?.slice(0, 1));
  if (!draft) return null;
  const selected = draft.services[0];

  function submit(): void {
    draft?.submit((result) => onDone(result.status === "confirmed" ? "Appointment booked." : "Appointment request sent."));
  }

  return (
    <>
      <DashboardModalBody>
<<<<<<< HEAD
        <form id={id} className="space-y-4" onSubmit={(event) => { event.preventDefault(); save(); }}>
          {booking ? (
            <dl className="rounded-lg bg-mist px-4 py-3">
              <dt className="text-xs text-muted">Current schedule</dt>
              <dd className="mt-1 text-sm font-semibold">
                <time dateTime={booking.startsAt}>
                  <CustomerResponsiveDateTimeText value={booking.startsAt} includeTime />
                </time>
              </dd>
              <dd className="mt-0.5 text-sm text-muted">{formatPreviewServices(booking.services)}</dd>
            </dl>
          ) : (
            <>
              <div className="flex flex-col gap-2">
                <label htmlFor={`${id}-service`} className="text-sm font-semibold">Service</label>
                <SelectField id={`${id}-service`} value={serviceName} onChange={setServiceName} placeholder="Choose a service"
                  options={previewServices.map((item) => ({ value: item.name, label: item.name, detail: formatPreviewPrice(item.price) }))} floating />
=======
        <form id={id} className="space-y-4" onSubmit={(event) => { event.preventDefault(); submit(); }}>
          {catalog.branches.length > 1 && (
            <div className="flex flex-col gap-2">
              <label htmlFor={`${id}-branch`} className="text-sm font-semibold">Branch</label>
              <SelectField id={`${id}-branch`} value={String(draft.branchIndex)} onChange={(value) => draft.setBranchIndex(Number(value))}
                options={catalog.branches.map((branch, index) => ({ value: String(index), label: branch.name }))} floating />
            </div>
          )}
          <div className="flex flex-col gap-2">
            <label htmlFor={`${id}-service`} className="text-sm font-semibold">Service</label>
            <SelectField id={`${id}-service`} value={selected?.id ?? ""} onChange={draft.setOnlyService} placeholder="Choose a service"
              options={draft.branch.bootstrap.services.map((item) => ({ value: item.id, label: item.name, detail: formatPeso(item.priceCents) }))} floating />
          </div>
          {draft.compatibleAddons.length > 0 && (
            <fieldset className="min-w-0">
              <legend className="mb-2 text-sm font-semibold">
                Additional Services / Add-Ons <span className="ml-1 text-xs font-normal text-muted">Optional</span>
              </legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {draft.compatibleAddons.map((addon) => (
                  <Checkbox key={addon.id} checked={draft.addons.some((item) => item.id === addon.id)} align="start"
                    onChange={(checked) => draft.toggleAddon(addon.id, checked)}
                    className="min-h-14 w-full rounded-lg border border-hairline px-3 py-2 transition-colors hover:bg-mist has-checked:border-burnt has-checked:bg-burnt/5"
                    label={
                      <span className="min-w-0">
                        <span className="block wrap-anywhere font-semibold">{addon.name}</span>
                        <span className="block text-xs text-muted">+{addon.durationMinutes} min · {formatPeso(addon.priceCents)}</span>
                      </span>
                    } />
                ))}
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577
              </div>
            </fieldset>
          )}
          <div className="space-y-2">
<<<<<<< HEAD
            <div className={booking ? undefined : "grid grid-cols-1 gap-4 sm:grid-cols-2"}>
              {!booking && (
                <div className="flex min-w-0 flex-col gap-2">
                  <label htmlFor={`${id}-date`} className="text-sm font-semibold">Preferred Date</label>
                  <DatePicker id={`${id}-date`} value={preferredDay} onChange={changeDate} ariaLabel="Choose preferred date"
                    dateFormat="long" mobileDateFormat="short"
                    min={bookingDays[0]?.day} max={bookingDays.at(-1)?.day}
                    isDateDisabled={(day) => !bookingDays.some((option) => option.day === day)}
                    disabled={bookingDays.length === 0} placeholder={bookingDays.length ? "Choose a date" : "No sample dates available"}
                  />
                </div>
              )}
=======
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577
              <div className="flex min-w-0 flex-col gap-2">
                <label htmlFor={`${id}-date`} className="text-sm font-semibold">Preferred Date</label>
                <DatePicker id={`${id}-date`} value={draft.day} onChange={draft.setDay} ariaLabel="Choose preferred date"
                  min={draft.today} max={draft.lastDay} isDateDisabled={(day) => !draft.isDayAvailable(day)}
                  disabled={!selected || draft.loading} placeholder={draft.loading ? "Loading…" : "Choose a date"} />
              </div>
              <div className="flex min-w-0 flex-col gap-2">
                <label htmlFor={`${id}-time`} className="text-sm font-semibold">Preferred Time</label>
                <SelectField id={`${id}-time`} value={draft.startsAt} onChange={draft.setStartsAt} describedBy={`${id}-zone`}
                  disabled={draft.slots.length === 0} placeholder={draft.slots.length ? "Choose a time" : "Choose a date first"}
                  options={draft.slots.map((slot) => ({ value: slot.startsAt, label: slot.startTimeLabel }))} floating />
              </div>
            </div>
            <p id={`${id}-zone`} className="text-xs text-muted">Times are shown in {timezoneLabel(draft.timezone)}.</p>
          </div>
          {draft.needsPhone && (
            <div className="flex flex-col gap-2">
              <label htmlFor={`${id}-phone`} className="text-sm font-semibold">Phone number</label>
              <input id={`${id}-phone`} type="tel" autoComplete="tel" maxLength={30} value={draft.phone}
                onChange={(event) => draft.setPhone(event.target.value)} className={inputClasses(false)} />
            </div>
          )}
          {draft.error && <p role="alert" className="text-sm font-semibold text-danger-dark">{draft.error}</p>}
          {selected && draft.hint && <p className="text-xs text-muted">{draft.hint}</p>}
        </form>
      </DashboardModalBody>
      <div className="shrink-0 px-4 sm:px-6">
        <dl aria-live="polite" aria-atomic="true" className="grid grid-cols-2 gap-3 rounded-lg bg-mist px-4 py-3 text-sm">
          <div>
            <dt className="text-xs text-muted">Estimated duration</dt>
            <dd className="mt-0.5 font-semibold tabular-nums">{selected ? `${draft.minutes} min` : "—"}</dd>
          </div>
          <div className="text-right">
            <dt className="text-xs text-muted">Total price</dt>
            <dd className="mt-0.5 font-semibold tabular-nums">{selected ? formatPeso(draft.cents) : "—"}</dd>
          </div>
        </dl>
      </div>
      <DashboardModalFooter>
        <Button variant="secondary" onClick={onDismiss}>{dismissLabel}</Button>
        <Button type="submit" form={id} size="dialog" variant="brand" disabled={Boolean(draft.hint) || draft.pending}>
          {draft.pending ? "Sending…" : "Request appointment"}
        </Button>
      </DashboardModalFooter>
    </>
  );
}
