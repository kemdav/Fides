"use client";

import { useId, useRef, useState, useTransition } from "react";
import type { FormEvent, JSX } from "react";
import {
  getCustomerRescheduleSlotsAction,
  rescheduleCustomerAppointmentAction,
} from "@/app/actions/customer-appointments";
import { Button } from "@/components/ui/button";
import {
  DashboardModalBody,
  DashboardModalFooter,
} from "@/components/ui/dashboard-modal";
import { DatePicker } from "@/components/ui/date-picker";
import { SelectField } from "@/components/ui/select-field";
import type {
  CustomerAppointmentDto,
  CustomerAppointmentRulesDto,
} from "@/features/customer-appointments/mappers";
import {
  formatAppointmentSchedule,
  formatPriceFromCents,
  manilaTimeLabel,
  shiftDay,
} from "./customer-appointments-format";

type AvailableSlot = { startsAt: string; label: string };

export function CustomerBookingTimeForm({
  tenantId,
  booking,
  rules,
  today,
  onClose,
  onRescheduled,
}: {
  tenantId: string;
  booking: CustomerAppointmentDto;
  rules: CustomerAppointmentRulesDto;
  today: string;
  onClose: () => void;
  onRescheduled: (updated: {
    appointmentId: string;
    startsAt: string;
    endsAt: string;
    status: "confirmed" | "pending_approval";
  }) => void;
}): JSX.Element {
  const id = useId();
  const [day, setDay] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [slots, setSlots] = useState<AvailableSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();
  const slotsRequestRef = useRef(0);

  const maxDate = shiftDay(today, Math.max(0, rules.maxAdvanceDays));
  const selectedSlotValid = slots.some((slot) => slot.startsAt === startsAt);

  function isClosedDate(isoDate: string): boolean {
    const closed = rules.closedWeekdays;
    if (!closed || closed.length === 0) return false;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
    if (!match) return false;
    const weekday = new Date(
      Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    ).getUTCDay();
    return closed.includes(weekday);
  }

  function handleDateChange(nextDay: string): void {
    const requestId = ++slotsRequestRef.current;
    setDay(nextDay);
    setStartsAt("");
    setSlots([]);
    setError("");

    if (!nextDay) {
      setLoadingSlots(false);
      return;
    }

    setLoadingSlots(true);
    void getCustomerRescheduleSlotsAction({
      tenantId,
      appointmentId: booking.id,
      date: nextDay,
    })
      .then((res) => {
        if (requestId !== slotsRequestRef.current) return;
        if (!res.ok) {
          setError(res.error);
          setSlots([]);
          return;
        }
        setSlots(res.value.slots);
      })
      .catch(() => {
        if (requestId !== slotsRequestRef.current) return;
        setError("Unable to load available times. Please try again.");
      })
      .finally(() => {
        if (requestId !== slotsRequestRef.current) return;
        setLoadingSlots(false);
      });
  }

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!selectedSlotValid || isPending) return;
    setError("");

    startTransition(async () => {
      const result = await rescheduleCustomerAppointmentAction({
        tenantId,
        appointmentId: booking.id,
        startsAt,
        expectedStart: booking.startsAt,
      });

      if (!result.ok) {
        setError(result.error);
        return;
      }

      onRescheduled({
        appointmentId: result.value.appointmentId,
        startsAt: result.value.startsAt ?? startsAt,
        endsAt: result.value.endsAt ?? booking.endsAt,
        status:
          result.value.status === "pending_approval"
            ? "pending_approval"
            : "confirmed",
      });
    });
  }

  const timePlaceholder = loadingSlots
    ? "Checking times..."
    : day && slots.length === 0
      ? "No times available"
      : "Choose a time";

  return (
    <>
      <DashboardModalBody>
        <form id={id} className="space-y-4" onSubmit={submit}>
          <dl className="rounded-lg bg-mist px-4 py-3 text-sm">
            <dt className="font-semibold text-muted">Current schedule</dt>
            <dd className="mt-1 font-semibold text-ink">
              {formatAppointmentSchedule(booking)}
            </dd>
          </dl>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="min-w-0 space-y-1.5">
              <label htmlFor={`${id}-date`} className="text-sm font-semibold">
                New date
              </label>
              <DatePicker
                id={`${id}-date`}
                min={today}
                max={maxDate}
                value={day}
                isDateDisabled={isClosedDate}
                disabled={isPending}
                onChange={handleDateChange}
              />
            </div>
            <div className="min-w-0 space-y-1.5">
              <label htmlFor={`${id}-time`} className="text-sm font-semibold">
                New time
              </label>
              <SelectField
                id={`${id}-time`}
                value={startsAt}
                onChange={(value) => {
                  setStartsAt(value);
                  setError("");
                }}
                floating
                disabled={isPending || loadingSlots || slots.length === 0}
                invalid={Boolean(error)}
                describedBy={`${id}-zone`}
                placeholder={timePlaceholder}
                options={slots.map((slot) => ({
                  value: slot.startsAt,
                  label: slot.label,
                }))}
              />
            </div>
          </div>

          <p id={`${id}-zone`} className="text-xs text-muted">
            {manilaTimeLabel}
            {day && !loadingSlots && slots.length === 0 && !error
              ? " · Choose another date."
              : ""}
          </p>

          {error && (
            <p role="alert" className="text-sm font-semibold text-danger-dark">
              {error}
            </p>
          )}

          <div className="space-y-2 rounded-lg bg-mist px-4 py-3 text-sm">
            <dl
              aria-live="polite"
              className="flex flex-wrap items-center justify-between gap-2"
            >
              <div>
                <dt className="text-xs text-muted">Duration</dt>
                <dd className="font-semibold">{booking.durationMinutes} min</dd>
              </div>
              <div className="text-right">
                <dt className="text-xs text-muted">Unchanged total</dt>
                <dd className="font-semibold">
                  {formatPriceFromCents(booking.totalCents)}
                </dd>
              </div>
            </dl>
            <p className="text-body">
              {booking.dbStatus === "confirmed"
                ? "Your new schedule will stay confirmed immediately. Any payment stays on this booking."
                : "Your request will be updated with the new schedule. Any payment stays on this booking."}
            </p>
          </div>
        </form>
      </DashboardModalBody>
      <DashboardModalFooter className="max-sm:[&>*]:flex-1">
        <Button
          variant="secondary"
          size="dialog"
          disabled={isPending}
          onClick={onClose}
        >
          Keep current schedule
        </Button>
        <Button
          variant="brand"
          size="dialog"
          type="submit"
          form={id}
          disabled={!selectedSlotValid || isPending || loadingSlots}
        >
          {isPending ? "Saving..." : "Confirm new schedule"}
        </Button>
      </DashboardModalFooter>
    </>
  );
}
