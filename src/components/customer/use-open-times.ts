"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { openTimesAction, rescheduleBookingAction } from "@/app/actions/customer-appointments";
import type { OpenTimes } from "@/features/customer-appointments/bookings";
import type { CustomerBooking } from "@/features/customer-appointments/model";

/** the times one of the customer's own bookings can move to, and moving it */
export function useReschedule(slug: string, booking: CustomerBooking | undefined, onDone: (message: string) => void): {
  open: OpenTimes | null;
  error: string;
  saving: boolean;
  save: (startsAt: string) => void;
} {
  const appointmentId = booking?.id;
  const target = useMemo(() => (appointmentId ? { slug, appointmentId } : null), [slug, appointmentId]);
  const [open, setOpen] = useState<OpenTimes | null>(null);
  const [error, setError] = useState("");
  const [reloads, setReloads] = useState(0);
  const [saving, startSaving] = useTransition();

  useEffect(() => {
    if (!target) return;
    let live = true;
    void openTimesAction(target).then((result) => {
      if (!live) return;
      if (result.ok) setOpen(result.value);
      else setError(result.error);
    });
    return () => { live = false; };
  }, [target, reloads]);

  function save(startsAt: string): void {
    if (!target || !booking) return;
    startSaving(async () => {
      const result = await rescheduleBookingAction(target, { startsAt, expectedStart: booking.startsAt });
      if (result.ok) {
        onDone(result.message ?? "Appointment moved.");
        return;
      }
      setError(result.error);
      // someone may have taken the time, so the list is read again
      setReloads((count) => count + 1);
    });
  }

  return { open, error, saving, save };
}
