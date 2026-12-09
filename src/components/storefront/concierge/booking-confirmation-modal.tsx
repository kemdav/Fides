"use client";

import { useId, type ReactElement } from "react";
import { Icon } from "@/components/admin/icon";
import { Button, Modal } from "@/components/ui";
import type { ConciergeBookingDraft } from "./concierge-types";

export type BookingConfirmationModalProps = {
  open: boolean;
  draft: ConciergeBookingDraft | null;
  onClose: () => void;
  onEdit: () => void;
  onConfirm: () => void;
};

export function BookingConfirmationModal({
  open,
  draft,
  onClose,
  onEdit,
  onConfirm,
}: BookingConfirmationModalProps): ReactElement {
  const titleId = useId();
  const rows: { label: string; value: string }[] = draft
    ? [
        { label: "Service", value: draft.service.name },
        { label: "Duration", value: draft.service.duration },
        { label: "Date", value: draft.dateLabel },
        { label: "Time", value: draft.time },
        { label: "Staff", value: "Any available staff member" },
      ]
    : [];

  return (
    <Modal
      open={open}
      onClose={onClose}
      unstyled
      closeOnBackdrop
      labelledBy={titleId}
      className="max-h-[calc(100dvh-2rem)] w-[min(28rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl bg-white p-6 text-ink shadow-popover sm:p-7"
    >
      <div className="flex flex-col gap-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h2 id={titleId} className="font-display text-2xl text-ink">
              Confirm your booking
            </h2>
            <p className="text-sm text-subtle">
              Please check the details below. Nothing is booked until you confirm.
            </p>
          </div>
          <Button
            variant="ghost"
            size="md"
            onClick={onClose}
            aria-label="Close"
            className="-mr-2 -mt-1 size-10 shrink-0 p-0! text-subtle"
          >
            <Icon name="close" className="size-5" />
          </Button>
        </div>

        {draft ? (
          <dl className="divide-y divide-line rounded-xl border border-line px-4">
            {rows.map((row) => (
              <div key={row.label} className="flex items-start justify-between gap-4 py-3">
                <dt className="text-sm text-subtle">{row.label}</dt>
                <dd className="text-right text-sm font-semibold text-ink">{row.value}</dd>
              </div>
            ))}
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-sm font-semibold text-ink">Total</dt>
              <dd className="text-base font-bold text-ink">{draft.service.price}</dd>
            </div>
          </dl>
        ) : null}

        <p className="flex gap-2 rounded-lg bg-mist px-3 py-2.5 text-xs text-body">
          <Icon name="clock" className="mt-px size-4 shrink-0 text-subtle" />
          Your preferred time is confirmed by the team once you finish booking.
        </p>

        <div className="flex flex-col-reverse gap-3 sm:flex-row">
          <Button variant="brand-outline" size="dialog" onClick={onEdit} className="w-full sm:flex-1">
            Edit details
          </Button>
          <Button variant="brand" size="dialog" onClick={onConfirm} className="w-full sm:flex-1">
            Confirm booking
          </Button>
        </div>
      </div>
    </Modal>
  );
}
