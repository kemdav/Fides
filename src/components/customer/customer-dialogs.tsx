"use client";

import { useId, useState } from "react";
import type { JSX } from "react";
import { Icon } from "@/components/admin/icon";
import { AppointmentCheckInCode } from "@/components/merchant/appointments/appointment-check-in-code";
import { AppointmentStatusPill } from "@/components/merchant/appointment-status-pill";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { SelectField } from "@/components/ui/select-field";
import { useTenant } from "@/providers/tenant-provider";
import type { CustomerDialog } from "./customer-dashboard-shell";
import {
  formatPreviewAppointment, formatPreviewPrice, manilaTimeLabel, previewServices, previewTimeOptions,
} from "./customer-preview-data";
import type { PreviewBooking, PreviewService, PreviewVisit } from "./customer-preview-data";

const titles = {
  booking: "Appointment details",
  reschedule: "Reschedule appointment",
  cancel: "Cancel appointment?",
  receipt: "Receipt details",
  book: "Book appointment",
  logout: "Log out of the customer preview?",
};

export function CustomerDialogs({ dialog, referenceDay, bookings, onClose, onBookingChange, onLogout }: {
  dialog: CustomerDialog | null;
  referenceDay: string;
  bookings: readonly PreviewBooking[];
  onClose: () => void;
  onBookingChange: (booking: PreviewBooking, message: string) => void;
  onLogout: () => void;
}): JSX.Element {
  const id = useId();
  const { businessName } = useTenant();

  return (
    <Modal open={Boolean(dialog)} onClose={onClose} labelledBy={id} closeOnBackdrop
      className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl p-5 sm:p-6">
      {dialog && (
        <>
          <header className="mb-4 flex items-center justify-between gap-2">
            <h2 id={id} className="break-words font-display text-2xl leading-tight">{titles[dialog.kind]}</h2>
            <Button autoFocus variant="ghost" onClick={onClose} aria-label="Close dialog"
              className="size-10 shrink-0 p-0! text-muted">
              <Icon name="close" className="size-5" />
            </Button>
          </header>
          {dialog.kind === "booking" && <BookingDetails booking={dialog.booking} />}
          {dialog.kind === "receipt" && <ReceiptDetails visit={dialog.visit} />}
          {(dialog.kind === "book" || dialog.kind === "reschedule") && (
            <BookingTimeForm key={dialog.kind} referenceDay={referenceDay} bookings={bookings}
              booking={dialog.kind === "reschedule" ? dialog.booking : undefined}
              initialService={dialog.kind === "book" ? dialog.service : undefined}
              onClose={onClose} onSave={onBookingChange} />
          )}
          {dialog.kind === "cancel" && (
            <>
              <p className="text-sm leading-6 text-body">
                Cancel your {dialog.booking.service.name.toLowerCase()} on {formatPreviewAppointment(dialog.booking.startsAt)}?
              </p>
              <div className="mt-5 flex flex-wrap justify-end gap-2">
                <Button variant="outline" onClick={onClose}>Keep appointment</Button>
                <Button variant="danger" onClick={() => onBookingChange({ ...dialog.booking, status: "Cancelled" }, "Appointment cancelled.")}>
                  Cancel appointment
                </Button>
              </div>
            </>
          )}
          {dialog.kind === "logout" && (
            <>
              <p className="text-sm leading-6 text-body">
                You’ll return to {businessName} and clear your changes to this preview.
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <Button variant="outline" onClick={onClose}>Stay here</Button>
                <Button variant="brand" onClick={onLogout}>Log out</Button>
              </div>
            </>
          )}
        </>
      )}
    </Modal>
  );
}

function BookingDetails({ booking }: { booking: PreviewBooking }): JSX.Element {
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-hairline p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold">{booking.service.name}</h3>
          <AppointmentStatusPill status={booking.status} className="rounded-full!" />
        </div>
        <p className="mt-1 text-sm text-muted">With {booking.service.specialist}</p>
        <p className="mt-3 text-sm font-semibold">{formatPreviewAppointment(booking.startsAt)}</p>
        <p className="text-xs text-muted">{manilaTimeLabel}</p>
        <p className="mt-2 text-sm text-body">{booking.service.duration} min · {formatPreviewPrice(booking.service.price)}</p>
      </div>
      {booking.status !== "Cancelled" && (
        <div className="space-y-2">
          <AppointmentCheckInCode code={`FIDES-PREVIEW-${booking.id}`} />
          <p className="text-xs text-muted">
            {booking.status === "Pending approval"
              ? "Sample pass. Check-in opens after approval."
              : "Sample QR pass for this preview."}
          </p>
        </div>
      )}
    </div>
  );
}

function ReceiptDetails({ visit }: { visit: PreviewVisit }): JSX.Element {
  const { businessName } = useTenant();
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold">{businessName}</p>
          <p className="text-sm text-muted">{formatPreviewAppointment(visit.startsAt)} Manila</p>
        </div>
        <p className="rounded-full bg-mist px-3 py-1 text-xs font-semibold">{visit.receiptNumber}</p>
      </div>
      <dl className="divide-y divide-hairline rounded-xl border border-hairline px-4 text-sm">
        <div className="flex justify-between gap-4 py-3"><dt>{visit.service.name}</dt><dd>{formatPreviewPrice(visit.service.price)}</dd></div>
        <div className="flex justify-between gap-4 py-3 font-semibold"><dt>Total paid</dt><dd>{formatPreviewPrice(visit.service.price)}</dd></div>
        <div className="flex justify-between gap-4 py-3"><dt>Payment method</dt><dd>{visit.method}</dd></div>
        <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-3"><dt>Reference number</dt><dd className="wrap-anywhere font-mono">{visit.reference}</dd></div>
      </dl>
    </div>
  );
}

function BookingTimeForm({ bookings, referenceDay, booking, initialService, onClose, onSave }: {
  bookings: readonly PreviewBooking[];
  referenceDay: string;
  booking?: PreviewBooking;
  initialService?: PreviewService;
  onClose: () => void;
  onSave: (booking: PreviewBooking, message: string) => void;
}): JSX.Element {
  const id = useId();
  const [serviceName, setServiceName] = useState<string>(initialService?.name ?? "");
  const [startsAt, setStartsAt] = useState("");
  const service = booking?.service ?? previewServices.find((item) => item.name === serviceName);
  const timeOptions = previewTimeOptions(referenceDay, booking)
    .filter((time) => !bookings.some((item) => item.status !== "Cancelled" && item.startsAt === time));

  function save(): void {
    if (!service || !timeOptions.includes(startsAt)) return;
    onSave({
      id: booking?.id ?? crypto.randomUUID(),
      service,
      startsAt,
      status: booking?.status ?? "Pending approval",
    }, booking ? "Appointment rescheduled." : "Appointment request added to your preview.");
  }

  return (
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); save(); }}>
      {booking ? (
        <p className="text-sm text-muted">{booking.service.name} · {formatPreviewAppointment(booking.startsAt)}</p>
      ) : (
        <div className="space-y-1.5">
          <label htmlFor={`${id}-service`} className="text-sm font-semibold">Service</label>
          <SelectField id={`${id}-service`} value={serviceName} onChange={setServiceName} placeholder="Choose a service"
            options={previewServices.map((item) => ({ value: item.name, label: item.name, detail: formatPreviewPrice(item.price) }))} />
        </div>
      )}
      <div className="space-y-1.5">
        <label htmlFor={`${id}-time`} className="text-sm font-semibold">{booking ? "New appointment time" : "Appointment time"}</label>
        <SelectField id={`${id}-time`} value={startsAt} onChange={setStartsAt} describedBy={`${id}-zone`}
          disabled={timeOptions.length === 0} placeholder={timeOptions.length ? "Choose a sample time" : "No sample times available"}
          options={timeOptions.map((time) => ({ value: time, label: formatPreviewAppointment(time) }))} />
        <p id={`${id}-zone`} className="text-xs text-muted">{manilaTimeLabel}</p>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" onClick={onClose}>Close</Button>
        <Button type="submit" variant="brand" disabled={!startsAt || !service}>
          {booking ? "Save new time" : "Request appointment"}
        </Button>
      </div>
    </form>
  );
}
