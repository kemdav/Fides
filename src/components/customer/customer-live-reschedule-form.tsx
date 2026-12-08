"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { FormEvent, JSX } from "react";
import { getAvailableSlots } from "@/app/(site)/[slug]/book/actions";
import { getCustomerBookingOptionsAction } from "@/app/(site)/[slug]/customer/actions";
import { rescheduleCustomerAppointmentAction } from "@/app/actions/customer-appointments";
import { Button } from "@/components/ui/button";
import { DashboardModalBody, DashboardModalFooter } from "@/components/ui/dashboard-modal";
import { DatePicker } from "@/components/ui/date-picker";
import { SelectField } from "@/components/ui/select-field";
import { addDaysToDateKey } from "@/lib/booking/availability";
import type { AvailableSlotsResultDto } from "@/lib/booking/dtos";
import { formatTimeManila } from "@/lib/date-utils";
import { useTenant } from "@/providers/tenant-provider";
import type { CustomerBookingOptions } from "@/features/customer-booking";
import { CustomerResponsiveDateTimeText } from "./customer-responsive-date-time";
import { useCustomerCurrentTime } from "./use-customer-current-time";
import { formatPreviewServices } from "./customer-preview-data";
import type { PreviewBooking } from "./customer-preview-data";

const EMPTY_SERVICE_IDS: string[] = [];

function hasFutureAvailableSlot(day: AvailableSlotsResultDto["days"][number], now: number): boolean {
  return day.slots.some((slot) => slot.available && Date.parse(slot.startsAt) > now);
}

function firstAvailableDate(availability: AvailableSlotsResultDto, now = Date.now()): string {
  return availability.days.find((day) => hasFutureAvailableSlot(day, now))?.date ?? "";
}

export function CustomerLiveRescheduleForm({
  booking,
  dismissLabel,
  onDismiss,
  onRescheduled,
}: {
  booking: PreviewBooking;
  dismissLabel: "Back" | "Close";
  onDismiss: () => void;
  onRescheduled: (booking: PreviewBooking, message: string) => void;
}): JSX.Element {
  const id = useId();
  const { id: tenantId, slug } = useTenant();
  const now = useCustomerCurrentTime();
  const [options, setOptions] = useState<CustomerBookingOptions | null>(null);
  const [optionsError, setOptionsError] = useState<string | null>(null);
  const [isLoadingOptions, setIsLoadingOptions] = useState(true);
  const [availability, setAvailability] = useState<AvailableSlotsResultDto | null>(null);
  const [availabilityError, setAvailabilityError] = useState<string | null>(null);
  const [isLoadingAvailability, setIsLoadingAvailability] = useState(false);
  const [selectedDate, setSelectedDate] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [retryAvailability, setRetryAvailability] = useState(0);
  const [retryOptions, setRetryOptions] = useState(0);
  const optionsRequest = useRef(0);
  const slotsRequest = useRef(0);
  const serviceIds = booking.serviceIds ?? EMPTY_SERVICE_IDS;
  const primaryServiceId = serviceIds[0] ?? "";
  const extraServiceIds = useMemo(() => serviceIds.slice(1), [serviceIds]);

  useEffect(() => {
    let active = true;
    const requestId = ++optionsRequest.current;
    void getCustomerBookingOptionsAction({
      slug,
      branchId: booking.branchId ?? undefined,
    }).then((result) => {
      if (!active || requestId !== optionsRequest.current) return;
      setIsLoadingOptions(false);
      if (!result.ok) {
        setOptionsError(result.error.message);
        return;
      }
      setOptions(result.data);
    }).catch(() => {
      if (!active || requestId !== optionsRequest.current) return;
      setIsLoadingOptions(false);
      setOptionsError("Unable to load booking options. Please try again.");
    });

    return () => {
      active = false;
      optionsRequest.current += 1;
    };
  }, [booking.branchId, retryOptions, slug]);

  const bootstrap = options?.bootstrap;
  const serviceNames = new Set(bootstrap?.services.map((service) => service.id) ?? []);
  const missingService = serviceIds.length === 0 || serviceIds.some((serviceId) => !serviceNames.has(serviceId));
  const branchId = booking.branchId ?? bootstrap?.branchId ?? undefined;
  const staffId = booking.staffId ?? "any";
  const availableDays = availability?.days ?? [];
  const daySlots = availableDays.find((day) => day.date === selectedDate)?.slots ?? [];
  const availableSlots = daySlots.filter(
    (slot) => slot.available && Date.parse(slot.startsAt) > now
  );
  const maxDate = bootstrap
    ? addDaysToDateKey(bootstrap.todayDateKey, Math.max(0, bootstrap.rules.maxAdvanceDays))
    : undefined;

  useEffect(() => {
    if (!bootstrap || !primaryServiceId || missingService) return;
    let active = true;
    const requestId = ++slotsRequest.current;
    void Promise.resolve().then(() => {
      if (!active || requestId !== slotsRequest.current) return null;
      setIsLoadingAvailability(true);
      setAvailabilityError(null);
      setAvailability(null);
      setSelectedDate("");
      setStartsAt("");
      return getAvailableSlots({
        slug,
        serviceId: primaryServiceId,
        extraServiceIds,
        addonIds: [],
        staffId,
        branchId,
        fromDate: bootstrap.todayDateKey,
        toDate: addDaysToDateKey(
          bootstrap.todayDateKey,
          Math.min(30, Math.max(0, bootstrap.rules.maxAdvanceDays))
        ),
      });
    }).then((result) => {
      if (!result || !active || requestId !== slotsRequest.current) return;
      setIsLoadingAvailability(false);
      if (!result.ok) {
        setAvailabilityError(result.error.message);
        return;
      }
      setAvailability(result.data);
      setSelectedDate(firstAvailableDate(result.data, Date.now()));
    }).catch(() => {
      if (!active || requestId !== slotsRequest.current) return;
      setIsLoadingAvailability(false);
      setAvailabilityError("Unable to load available times. Please try again.");
    });

    return () => {
      active = false;
      slotsRequest.current += 1;
    };
  }, [
    bootstrap,
    branchId,
    extraServiceIds,
    missingService,
    primaryServiceId,
    retryAvailability,
    slug,
    staffId,
  ]);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!startsAt || !tenantId || !booking.id || !booking.startsAt) return;
    if (Date.parse(startsAt) <= new Date().getTime()) {
      setStartsAt("");
      setSubmitError("That time has passed. Choose another available time.");
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const result = await rescheduleCustomerAppointmentAction({
        tenantId,
        appointmentId: booking.id,
        startsAt,
        expectedStart: booking.startsAt,
      });
      if (!result.ok) {
        setSubmitError(result.error);
        return;
      }

      onRescheduled(
        {
          ...booking,
          startsAt: result.value.startsAt ?? startsAt,
          status: result.value.status === "confirmed" ? "Confirmed" : "Pending approval",
        },
        result.message ?? "Appointment rescheduled."
      );
    } catch {
      setSubmitError("Unable to reschedule this appointment. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const canSubmit = Boolean(
    startsAt && Date.parse(startsAt) > now && !isSubmitting && !isLoadingAvailability
  );

  return (
    <>
      <DashboardModalBody>
        <form id={id} className="space-y-4" onSubmit={submit} aria-busy={isLoadingOptions || isSubmitting}>
          <dl className="rounded-lg bg-mist px-4 py-3">
            <dt className="text-xs text-muted">Current schedule</dt>
            <dd className="mt-1 text-sm font-semibold">
              <time dateTime={booking.startsAt}>
                <CustomerResponsiveDateTimeText value={booking.startsAt} includeTime />
              </time>
            </dd>
            <dd className="mt-0.5 text-sm text-muted">{formatPreviewServices(booking.services)}</dd>
          </dl>

          {isLoadingOptions && <p role="status" className="text-sm text-muted">Loading booking options…</p>}
          {optionsError && (
            <div role="alert" className="space-y-2 text-sm font-semibold text-danger-dark">
              <p>{optionsError}</p>
              <Button type="button" variant="secondary" size="sm" onClick={() => {
                setOptionsError(null);
                setIsLoadingOptions(true);
                setRetryOptions((current) => current + 1);
              }}>
                Retry loading options
              </Button>
            </div>
          )}
          {bootstrap && missingService && (
            <p role="alert" className="text-sm font-semibold text-danger-dark">
              One or more services in this appointment are no longer available for rescheduling online.
            </p>
          )}

          {bootstrap && !missingService && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="min-w-0 space-y-1.5">
                  <label htmlFor={`${id}-date`} className="text-sm font-semibold">New appointment date</label>
                  <DatePicker id={`${id}-date`} value={selectedDate} min={bootstrap.todayDateKey} max={maxDate}
                    dateFormat="long" mobileDateFormat="short"
                    onChange={(value) => { setSelectedDate(value); setStartsAt(""); }}
                    isDateDisabled={(day) => !availableDays.some((option) =>
                      option.date === day && hasFutureAvailableSlot(option, now))}
                    disabled={!availability || availableDays.every((day) =>
                      !hasFutureAvailableSlot(day, now))}
                    placeholder={isLoadingAvailability ? "Loading available dates" : "Choose a date"} />
                </div>
                <div className="min-w-0 space-y-1.5">
                  <label htmlFor={`${id}-time`} className="text-sm font-semibold">Available time</label>
                  <SelectField id={`${id}-time`} value={startsAt} onChange={setStartsAt}
                    disabled={availableSlots.length === 0} floating
                    placeholder={isLoadingAvailability ? "Loading available times" : "Choose a time"}
                    options={availableSlots.map((slot) => ({
                      value: slot.startsAt,
                      label: formatTimeManila(slot.startsAt),
                    }))} />
                </div>
              </div>
              <p className="text-xs text-muted">Times shown in {bootstrap.rules.timezone}.</p>
              {isLoadingAvailability && <p role="status" className="text-sm text-muted">Checking availability…</p>}
              {availability && availableDays.every((day) => !day.slots.some((slot) => slot.available)) && (
                <p role="status" className="text-sm text-muted">No available times for this appointment in the current booking window.</p>
              )}
              {availabilityError && (
                <div role="alert" className="space-y-2 text-sm font-semibold text-danger-dark">
                  <p>{availabilityError}</p>
                  <Button type="button" variant="secondary" size="sm" onClick={() => setRetryAvailability((current) => current + 1)}>
                    Retry available times
                  </Button>
                </div>
              )}
            </>
          )}
          {submitError && <p role="alert" className="text-sm font-semibold text-danger-dark">{submitError}</p>}
        </form>
      </DashboardModalBody>
      <DashboardModalFooter>
        <Button variant="secondary" onClick={onDismiss}>{dismissLabel}</Button>
        <Button type="submit" form={id} size="dialog" variant="brand" disabled={!canSubmit}>
          {isSubmitting ? "Saving…" : booking.status === "Pending approval" ? "Request reschedule" : "Save schedule"}
        </Button>
      </DashboardModalFooter>
    </>
  );
}
