"use client";

import Link from "next/link";
import { useId, useState, useTransition } from "react";
import type { JSX } from "react";
import { cancelBookingAction } from "@/app/actions/customer-appointments";
import { StatusPill } from "@/components/admin/primitives";
import { AppointmentCheckInCode } from "@/components/merchant/appointments/appointment-check-in-code";
import { Button, buttonClasses } from "@/components/ui/button";
import { DashboardModal, DashboardModalBody, DashboardModalFooter, DashboardModalHeader } from "@/components/ui/dashboard-modal";
import { BOOKING_STATUS, bookingSchedule, bookingTitle } from "@/features/customer-appointments/model";
import type { CustomerBooking } from "@/features/customer-appointments/model";
import type { BookingTarget } from "@/features/customer-appointments/schema";
import { formatPeso } from "@/lib/payments";
import { CustomerRescheduleForm } from "./customer-booking-time-form";

export type BookingDialog = { kind: "details" | "reschedule" | "cancel"; booking: CustomerBooking };

const TITLES: Record<BookingDialog["kind"], string> = {
  details: "Appointment details",
  reschedule: "Reschedule appointment",
  cancel: "Cancel appointment?",
};

export function CustomerBookingDialogs({ dialog, target, slug, onClose, onOpen, onDone }: {
  dialog: BookingDialog | null;
  target: BookingTarget | null;
  slug: string;
  onClose: () => void;
  onOpen: (dialog: BookingDialog) => void;
  onDone: (message: string) => void;
}): JSX.Element {
  const titleId = useId();

  return (
    <DashboardModal open={Boolean(dialog)} labelledBy={titleId} onClose={onClose}>
      {dialog && target ? (
        <>
          <DashboardModalHeader key={dialog.kind} titleId={titleId} title={TITLES[dialog.kind]} onClose={onClose}
            description={`${bookingTitle(dialog.booking)} · ${dialog.booking.reference}`}
            badge={dialog.kind === "details" && (
              <StatusPill tone={BOOKING_STATUS[dialog.booking.status].tone}>{BOOKING_STATUS[dialog.booking.status].label}</StatusPill>
            )} />
          {dialog.kind === "details" ? <BookingDetails booking={dialog.booking} slug={slug} onOpen={onOpen} onClose={onClose} /> : null}
          {dialog.kind === "reschedule" ? <CustomerRescheduleForm booking={dialog.booking} target={target} onClose={onClose} onDone={onDone} /> : null}
          {dialog.kind === "cancel" ? <CancelBooking booking={dialog.booking} target={target} onClose={onClose} onDone={onDone} /> : null}
        </>
      ) : null}
    </DashboardModal>
  );
}

/** everything known about one visit, shown in the dialog and on the page an email links to */
export function BookingFacts({ booking }: { booking: CustomerBooking }): JSX.Element {
  const fields: [string, string | null][] = [
    ["Service", bookingTitle(booking)],
    ["With", booking.staffName],
    ["Schedule", `${bookingSchedule(booking)} (${booking.timezone})`],
    ["Branch", booking.branchName],
    ["Address", booking.address],
    ["Total", formatPeso(booking.totalCents)],
    ["Booking reference", booking.reference],
  ];

  return (
    <>
      <dl className="grid gap-4 rounded-lg bg-mist p-4 sm:grid-cols-2">
        {fields.filter((field): field is [string, string] => Boolean(field[1])).map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="mt-1 wrap-anywhere text-sm font-semibold text-ink">{value}</dd>
          </div>
        ))}
      </dl>
      {booking.status === "confirmed" && booking.group === "upcoming" ? (
        <section aria-label="Check-in pass" className="space-y-2">
          <AppointmentCheckInCode code={booking.id} />
          <p className="text-xs text-muted">Show this at the front desk. It works for one check-in.</p>
        </section>
      ) : null}
      {booking.status === "pending_approval" ? (
        <p className="rounded-lg bg-warn-bg px-4 py-3 text-sm text-warn-fg">Your check-in code appears once the business confirms your request.</p>
      ) : null}
      {booking.notice ? <p className="rounded-lg bg-mist px-4 py-3 text-sm leading-6 text-body">{booking.notice}</p> : null}
    </>
  );
}

function BookingDetails({ booking, slug, onOpen, onClose }: {
  booking: CustomerBooking;
  slug: string;
  onOpen: (dialog: BookingDialog) => void;
  onClose: () => void;
}): JSX.Element {
  return (
    <>
      <DashboardModalBody><BookingFacts booking={booking} /></DashboardModalBody>
      <DashboardModalFooter className="max-sm:[&>*]:flex-1">
        <Link href={`/${slug}/contact`} className={buttonClasses({ variant: "outline", size: "dialog", className: "sm:mr-auto" })}>Contact business</Link>
        {booking.canCancel ? <Button variant="outline" size="dialog" onClick={() => onOpen({ kind: "cancel", booking })}>Cancel booking</Button> : null}
        {booking.canReschedule ? <Button variant="brand" size="dialog" onClick={() => onOpen({ kind: "reschedule", booking })}>Reschedule</Button> : null}
        <Button variant="secondary" size="dialog" onClick={onClose}>Close</Button>
      </DashboardModalFooter>
    </>
  );
}

function CancelBooking({ booking, target, onClose, onDone }: {
  booking: CustomerBooking;
  target: BookingTarget;
  onClose: () => void;
  onDone: (message: string) => void;
}): JSX.Element {
  const [error, setError] = useState("");
  const [saving, startSaving] = useTransition();

  function cancel(): void {
    startSaving(async () => {
      const result = await cancelBookingAction(target);
      if (result.ok) onDone(result.message ?? "Appointment cancelled.");
      else setError(result.error);
    });
  }

  return (
    <>
      <DashboardModalBody>
        <div className="rounded-lg bg-mist px-4 py-3 text-sm">
          <p className="font-semibold text-ink">{bookingSchedule(booking)}</p>
          <p className="mt-0.5 text-muted">{booking.timezone}</p>
        </div>
        <p className="text-sm leading-6 text-body">This frees the time for someone else and cannot be undone. Do you want to cancel?</p>
        {error ? <p role="alert" className="text-sm font-semibold text-danger-dark">{error}</p> : null}
      </DashboardModalBody>
      <DashboardModalFooter className="max-sm:[&>*]:flex-1">
        <Button variant="secondary" size="dialog" onClick={onClose}>Keep appointment</Button>
        <Button variant="danger" size="dialog" disabled={saving} onClick={cancel}>{saving ? "Cancelling…" : "Cancel appointment"}</Button>
      </DashboardModalFooter>
    </>
  );
}
