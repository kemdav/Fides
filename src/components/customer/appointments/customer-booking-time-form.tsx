"use client";

import { useId, useState } from "react";
import type { FormEvent, JSX } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DashboardModalBody, DashboardModalFooter } from "@/components/ui/dashboard-modal";
import { DatePicker } from "@/components/ui/date-picker";
import { inputClasses } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
<<<<<<< HEAD
import { formatTimeManila } from "@/lib/date-utils";
import { CustomerResponsiveDateTimeText } from "../customer-responsive-date-time";
import {
  availableBookingTimes, bookingEstimate, formatPreviewPrice, manilaTimeLabel,
  previewAddOns, previewPackages, previewServices, shiftDay,
} from "./customer-preview-data";
import type { AddOnId, BookingSelection, PreviewBooking } from "./customer-preview-data";
=======
import { bookedMinutes, bookingSchedule, timezoneLabel } from "@/features/customer-appointments/model";
import type { CustomerBooking, PortalCatalog } from "@/features/customer-appointments/model";
import { formatPeso } from "@/lib/payments";
import { useNewBooking } from "../use-new-booking";
import { useReschedule } from "../use-open-times";
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577

type FormProps = {
  slug: string;
  catalog: PortalCatalog | null;
  businessName: string;
  onClose: () => void;
  onDone: (message: string) => void;
};

export function CustomerBookingTimeForm({ mode, booking, ...props }: FormProps & { mode: "book" | "reschedule"; booking?: CustomerBooking }): JSX.Element {
  if (mode === "reschedule" && booking) return <RescheduleFields booking={booking} {...props} />;
  if (props.catalog) return <NewBookingFields {...props} catalog={props.catalog} serviceId={booking?.serviceIds[0]} />;
  return (
    <>
      <DashboardModalBody><p className="text-sm text-body">This business is not taking online bookings right now.</p></DashboardModalBody>
      <DashboardModalFooter><Button variant="secondary" size="dialog" onClick={props.onClose}>Close</Button></DashboardModalFooter>
    </>
  );
}

function RescheduleFields({ slug, booking, onClose, onDone }: FormProps & { booking: CustomerBooking }): JSX.Element {
  const id = useId();
  const { open, error, saving, save } = useReschedule(slug, booking, onDone);
  const [day, setDay] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const times = open?.days.find((item) => item.date === day)?.times ?? [];
  const canSave = times.some((time) => time.startsAt === startsAt) && !saving;

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (canSave) save(startsAt);
  }

  return (
    <>
      <DashboardModalBody>
<<<<<<< HEAD
        <form id={id} className="space-y-4" onSubmit={save}>
          {reschedule ? (
            <dl className="rounded-lg bg-mist px-4 py-3 text-sm">
              <dt className="font-semibold text-muted">Current schedule</dt>
              <dd className="mt-1 font-semibold text-ink">
                <time dateTime={reschedule.startsAt}>
                  <CustomerResponsiveDateTimeText value={reschedule.startsAt} includeTime />
                </time>
              </dd>
=======
        <form id={id} className="space-y-4" onSubmit={submit}>
          <dl className="rounded-lg bg-mist px-4 py-3 text-sm">
            <dt className="font-semibold text-muted">Current schedule</dt>
            <dd className="mt-1 font-semibold text-ink">{bookingSchedule(booking)}</dd>
          </dl>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="min-w-0 space-y-1.5">
              <label htmlFor={`${id}-date`} className="text-sm font-semibold">New date</label>
              <DatePicker id={`${id}-date`} min={open?.days[0]?.date} max={open?.days.at(-1)?.date} value={day} disabled={!open?.days.length}
                isDateDisabled={(value) => !open?.days.some((item) => item.date === value)}
                placeholder={open ? (open.days.length ? "Choose a date" : "No dates available") : "Loading…"}
                onChange={(value) => { setDay(value); setStartsAt(""); }} />
            </div>
            <div className="min-w-0 space-y-1.5">
              <label htmlFor={`${id}-time`} className="text-sm font-semibold">New time</label>
              <SelectField id={`${id}-time`} value={startsAt} onChange={setStartsAt} floating
                disabled={times.length === 0} invalid={Boolean(error)} describedBy={`${id}-zone`}
                placeholder="Choose a time" options={times.map((time) => ({ value: time.startsAt, label: time.label }))} />
            </div>
          </div>
          <p id={`${id}-zone`} className="text-xs text-muted">{timezoneLabel(booking.timezone)}</p>
          {error && <p role="alert" className="text-sm font-semibold text-danger-dark">{error}</p>}
          <div className="space-y-2 rounded-lg bg-mist px-4 py-3 text-sm">
            <dl className="flex flex-wrap items-center justify-between gap-2">
              <div><dt className="text-xs text-muted">Duration</dt><dd className="font-semibold">{bookedMinutes(booking.startsAt, booking.endsAt)} min</dd></div>
              <div className="text-right"><dt className="text-xs text-muted">Unchanged total</dt><dd className="font-semibold">{formatPeso(booking.totalCents)}</dd></div>
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577
            </dl>
            <p className="text-body">Your booking keeps its current status, and any payment stays on it.</p>
          </div>
        </form>
      </DashboardModalBody>
      <DashboardModalFooter className="max-sm:[&>*]:flex-1">
        <Button variant="secondary" size="dialog" onClick={onClose}>Keep current schedule</Button>
        <Button variant="brand" size="dialog" type="submit" form={id} disabled={!canSave}>{saving ? "Saving…" : "Confirm new schedule"}</Button>
      </DashboardModalFooter>
    </>
  );
}

function NewBookingFields({ slug, catalog, businessName, serviceId, onClose, onDone }: FormProps & {
  catalog: PortalCatalog;
  serviceId?: string;
}): JSX.Element | null {
  const id = useId();
  const draft = useNewBooking(slug, catalog, serviceId ? [serviceId] : []);
  if (!draft) return null;
  const selected = draft.services[0];

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    draft?.submit((result) => onDone(result.status === "confirmed" ? "Appointment booked" : "Appointment requested · Pending approval"));
  }

  return (
    <>
      <DashboardModalBody>
        <form id={id} className="space-y-4" onSubmit={submit}>
          {catalog.branches.length > 1 && (
            <div className="space-y-1.5">
              <label htmlFor={`${id}-branch`} className="text-sm font-semibold">Branch</label>
              <SelectField id={`${id}-branch`} value={String(draft.branchIndex)} onChange={(value) => draft.setBranchIndex(Number(value))} floating
                options={catalog.branches.map((branch, index) => ({ value: String(index), label: branch.name }))} />
            </div>
          )}
          <div className="space-y-1.5">
            <label htmlFor={`${id}-service`} className="text-sm font-semibold">Service</label>
            <SelectField id={`${id}-service`} value={selected?.id ?? ""} onChange={draft.setOnlyService} placeholder="Choose a service" floating
              options={draft.branch.bootstrap.services.map((item) => ({ value: item.id, label: item.name, detail: formatPeso(item.priceCents) }))} />
          </div>
          {draft.compatibleAddons.length > 0 && (
            <fieldset className="min-w-0">
              <legend className="mb-2 text-sm font-semibold">Add-ons <span className="text-xs font-normal text-muted">(optional)</span></legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {draft.compatibleAddons.map((addon) => (
                  <Checkbox key={addon.id} checked={draft.addons.some((item) => item.id === addon.id)} align="start"
                    onChange={(checked) => draft.toggleAddon(addon.id, checked)}
                    className="min-h-12 w-full rounded-lg border border-hairline px-3 py-2 hover:bg-mist has-checked:border-burnt has-checked:bg-burnt/5"
                    label={<span className="min-w-0">
                      <span className="block font-semibold">{addon.name}</span>
                      <span className="block text-xs text-muted">+{addon.durationMinutes} min · {formatPeso(addon.priceCents)}</span>
                    </span>}
                  />
                ))}
              </div>
            </fieldset>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="min-w-0 space-y-1.5">
<<<<<<< HEAD
              <label htmlFor={`${id}-date`} className="text-sm font-semibold">{reschedule ? "New date" : "Appointment date"}</label>
              <DatePicker id={`${id}-date`} min={today} max={shiftDay(today, 30)} value={day} disabled={!selection}
                dateFormat="long" mobileDateFormat="short"
                onChange={(value) => { setDay(value); resetTime(); }} />
=======
              <label htmlFor={`${id}-date`} className="text-sm font-semibold">Appointment date</label>
              <DatePicker id={`${id}-date`} min={draft.today} max={draft.lastDay} value={draft.day} disabled={!selected || draft.loading}
                isDateDisabled={(day) => !draft.isDayAvailable(day)} placeholder={draft.loading ? "Loading…" : "Choose a date"} onChange={draft.setDay} />
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577
            </div>
            <div className="min-w-0 space-y-1.5">
              <label htmlFor={`${id}-time`} className="text-sm font-semibold">Appointment time</label>
              <SelectField id={`${id}-time`} value={draft.startsAt} onChange={draft.setStartsAt} floating
                disabled={draft.slots.length === 0} describedBy={`${id}-zone`} placeholder="Choose a time"
                options={draft.slots.map((slot) => ({ value: slot.startsAt, label: slot.startTimeLabel }))} />
            </div>
          </div>
          <p id={`${id}-zone`} className="text-xs text-muted">{timezoneLabel(draft.timezone)}</p>
          {draft.needsPhone && (
            <div className="space-y-1.5">
              <label htmlFor={`${id}-phone`} className="text-sm font-semibold">Phone number</label>
              <input id={`${id}-phone`} type="tel" autoComplete="tel" maxLength={30} value={draft.phone}
                onChange={(event) => draft.setPhone(event.target.value)} className={inputClasses(false)} />
            </div>
          )}
          {draft.error && <p role="alert" className="text-sm font-semibold text-danger-dark">{draft.error}</p>}
          {selected && draft.hint && <p className="text-xs text-muted">{draft.hint}</p>}

          {selected && (
            <div className="space-y-2 rounded-lg bg-mist px-4 py-3 text-sm">
              <dl aria-live="polite" className="flex flex-wrap items-center justify-between gap-2">
                <div><dt className="text-xs text-muted">Duration</dt><dd className="font-semibold">{draft.minutes} min</dd></div>
                <div className="text-right"><dt className="text-xs text-muted">Current total</dt><dd className="font-semibold">{formatPeso(draft.cents)}</dd></div>
              </dl>
              <p className="text-body">
                {draft.branch.bootstrap.rules.autoConfirm ? "Your booking is confirmed right away." : `${businessName} will review your request.`}
                {" "}No online payment is taken.
              </p>
            </div>
          )}
        </form>
      </DashboardModalBody>
      <DashboardModalFooter className="max-sm:[&>*]:flex-1">
        <Button variant="secondary" size="dialog" onClick={onClose}>Keep browsing</Button>
        <Button variant="brand" size="dialog" type="submit" form={id} disabled={Boolean(draft.hint) || draft.pending}>
          {draft.pending ? "Sending…" : "Request appointment"}
        </Button>
      </DashboardModalFooter>
    </>
  );
}
