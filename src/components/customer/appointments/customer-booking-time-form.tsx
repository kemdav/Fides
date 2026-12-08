"use client";

import { useEffect, useState, useTransition } from "react";
import type { JSX } from "react";
import { openTimesAction, rescheduleBookingAction } from "@/app/actions/customer-appointments";
import { Button } from "@/components/ui/button";
import { DashboardModalBody, DashboardModalFooter } from "@/components/ui/dashboard-modal";
import type { OpenTimes } from "@/features/customer-appointments/bookings";
import { bookingSchedule } from "@/features/customer-appointments/model";
import type { CustomerBooking } from "@/features/customer-appointments/model";
import type { BookingTarget } from "@/features/customer-appointments/schema";
import { cn } from "@/lib/utils";
import { BookingCalendar } from "../customer-booking-calendar";

/** move a booking: only times the business can really take are offered */
export function CustomerRescheduleForm({ booking, target, onClose, onDone }: {
  booking: CustomerBooking;
  target: BookingTarget;
  onClose: () => void;
  onDone: (message: string) => void;
}): JSX.Element {
  const [open, setOpen] = useState<OpenTimes | null>(null);
  const [day, setDay] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [error, setError] = useState("");
  const [saving, startSaving] = useTransition();
  const [reloads, setReloads] = useState(0);

  useEffect(() => {
    let live = true;
    void openTimesAction(target).then((result) => {
      if (!live) return;
      if (result.ok) {
        setOpen(result.value);
        setDay((current) => (result.value.days.some((item) => item.date === current) ? current : (result.value.days[0]?.date ?? "")));
      } else {
        setError(result.error);
      }
    });
    return () => { live = false; };
  }, [target, reloads]);

  const times = open?.days.find((item) => item.date === day)?.times ?? [];

  function save(): void {
    startSaving(async () => {
      const result = await rescheduleBookingAction(target, { startsAt, expectedStart: booking.startsAt });
      if (result.ok) {
        onDone(result.message ?? "Appointment moved.");
        return;
      }
      setError(result.error);
      setStartsAt("");
      // someone may have taken the time, so the list is read again
      setReloads((count) => count + 1);
    });
  }

  return (
    <>
      <DashboardModalBody>
        <dl className="rounded-lg bg-mist px-4 py-3 text-sm">
          <dt className="font-semibold text-muted">Current schedule</dt>
          <dd className="mt-1 font-semibold text-ink">{bookingSchedule(booking)}</dd>
        </dl>
        {!open && !error ? <p role="status" className="text-sm text-muted">Loading open times…</p> : null}
        {open && open.days.length === 0 ? (
          <p className="text-sm text-body">There are no open times to move to right now. Please contact the business.</p>
        ) : null}
        {open && open.days.length > 0 ? (
          <>
            <BookingCalendar key={open.today} today={open.today} day={day}
              isDayAvailable={(date) => open.days.some((item) => item.date === date)}
              onDayChange={(date) => { setDay(date); setStartsAt(""); setError(""); }} />
            <fieldset className="min-w-0">
              <legend className="mb-2 text-sm font-semibold text-ink">New time</legend>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {times.map((time) => (
                  <Button key={time.startsAt} size="sm" variant={time.startsAt === startsAt ? "brand" : "outline"}
                    aria-pressed={time.startsAt === startsAt} className={cn("min-h-10 px-1! tabular-nums")}
                    onClick={() => { setStartsAt(time.startsAt); setError(""); }}>
                    {time.label}
                  </Button>
                ))}
              </div>
              <p className="mt-2 text-xs text-muted">Times are in {open.timezone}.</p>
            </fieldset>
          </>
        ) : null}
        {error ? <p role="alert" className="text-sm font-semibold text-danger-dark">{error}</p> : null}
      </DashboardModalBody>
      <DashboardModalFooter className="max-sm:[&>*]:flex-1">
        <Button variant="secondary" size="dialog" onClick={onClose}>Keep current time</Button>
        <Button variant="brand" size="dialog" disabled={!startsAt || saving} onClick={save}>
          {saving ? "Saving…" : "Move appointment"}
        </Button>
      </DashboardModalFooter>
    </>
  );
}
