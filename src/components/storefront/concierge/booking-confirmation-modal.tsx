"use client";

import { useEffect, useId, useState, type FormEvent, type ReactElement } from "react";
import {
  confirmConciergeBookingAction,
  previewConciergeBookingAction,
} from "@/app/actions/concierge";
import { Icon } from "@/components/admin/icon";
import { Button, buttonClasses, CheckIcon, inputClasses, Modal } from "@/components/ui";
import { Spinner } from "@/components/ui/spinner";
import type {
  ConciergeBookingConfirmationView,
  ConciergeBookingDraftView,
  ConciergeBookingPreviewView,
  ConciergeContactPrefillView,
  ConciergeOptionView,
} from "@/features/concierge/types";
import { CONNECTION_LOST } from "@/lib/connection";
import { buildConfirmBookingInput } from "./concierge-types";

type ReadyPreview = Extract<ConciergeBookingPreviewView, { ready: true }>;

type ModalPhase =
  | { kind: "checking" }
  | { kind: "error"; message: string }
  | { kind: "unavailable"; message: string; alternatives: ConciergeOptionView[] }
  | { kind: "ready"; preview: ReadyPreview }
  | { kind: "confirmed"; confirmation: ConciergeBookingConfirmationView };

export type BookingConfirmationModalProps = {
  open: boolean;
  slug: string;
  draft: ConciergeBookingDraftView | null;
  staffId: string | null;
  signedInContact: ConciergeContactPrefillView | null;
  onClose: () => void;
  onEdit: () => void;
  onSelectAlternative: (option: ConciergeOptionView) => void;
  onConfirmed: (confirmation: ConciergeBookingConfirmationView) => void;
};

function summaryRows(summary: ConciergeBookingDraftView): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [
    { label: "Service", value: summary.service.name },
    { label: "Duration", value: `${summary.totalDurationMinutes} min` },
    { label: "Date", value: summary.dateLabel },
    { label: "Time", value: summary.time },
    { label: "Staff", value: summary.staffName },
  ];
  if (summary.branchName) {
    rows.push({ label: "Branch", value: summary.branchName });
  }
  return rows;
}

async function loadPreviewPhase(
  slug: string,
  target: ConciergeBookingDraftView,
  staffId: string | null,
  fallbackMessage?: string
): Promise<ModalPhase> {
  try {
    const result = await previewConciergeBookingAction({
      slug,
      serviceId: target.service.id,
      staffId,
      ...(target.branchId ? { branchId: target.branchId } : {}),
      startsAt: target.startsAt,
    });
    if (!result.ok) return { kind: "error", message: result.error };
    if (!result.value.ready) {
      return {
        kind: "unavailable",
        message: fallbackMessage ?? result.value.message,
        alternatives: result.value.alternatives,
      };
    }
    return { kind: "ready", preview: result.value };
  } catch {
    return { kind: "error", message: CONNECTION_LOST };
  }
}

export function BookingConfirmationModal({
  open,
  slug,
  draft,
  staffId,
  signedInContact,
  onClose,
  onEdit,
  onSelectAlternative,
  onConfirmed,
}: BookingConfirmationModalProps): ReactElement | null {
  const titleId = useId();
  const nameId = useId();
  const emailId = useId();
  const phoneId = useId();
  const notesId = useId();

  const [phase, setPhase] = useState<ModalPhase>({ kind: "checking" });
  const [customerName, setCustomerName] = useState(signedInContact?.name ?? "");
  const [customerEmail, setCustomerEmail] = useState(signedInContact?.email ?? "");
  const [customerPhone, setCustomerPhone] = useState(signedInContact?.phone ?? "");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function runPreview(target: ConciergeBookingDraftView, fallbackMessage?: string): Promise<void> {
    setPhase({ kind: "checking" });
    setSubmitError(null);
    setFieldErrors({});
    setPhase(await loadPreviewPhase(slug, target, staffId, fallbackMessage));
  }

  useEffect(() => {
    if (!open || !draft) return;
    let cancelled = false;
    void loadPreviewPhase(slug, draft, staffId).then((next) => {
      if (!cancelled) setPhase(next);
    });
    return () => {
      cancelled = true;
    };
  }, [draft, open, slug, staffId]);

  if (!draft) return null;

  function clearFieldError(field: string): void {
    setFieldErrors((current) => {
      if (!(field in current)) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  async function handleConfirmSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (phase.kind !== "ready" || submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    setFieldErrors({});

    try {
      const result = await confirmConciergeBookingAction(
        buildConfirmBookingInput({
          slug,
          summary: phase.preview.summary,
          staffId,
          customerName,
          customerEmail,
          customerPhone,
          notes,
        })
      );
      if (!result.ok) {
        if (result.code === "CONFLICT") {
          await runPreview(phase.preview.summary, result.error);
          return;
        }
        setSubmitError(result.error);
        setFieldErrors(result.fieldErrors ?? {});
        return;
      }
      setPhase({ kind: "confirmed", confirmation: result.value });
      onConfirmed(result.value);
    } catch {
      setSubmitError(CONNECTION_LOST);
    } finally {
      setSubmitting(false);
    }
  }

  const activeSummary = phase.kind === "ready" ? phase.preview.summary : draft;
  const heading =
    phase.kind === "confirmed"
      ? phase.confirmation.status === "confirmed"
        ? "Booking confirmed"
        : "Booking request received"
      : "Confirm your booking";
  const subtitle =
    phase.kind === "confirmed"
      ? "Confirmation details have been sent to your email."
      : "Please check the details below. Nothing is booked until you confirm.";

  return (
    <Modal
      open={open}
      onClose={submitting ? () => undefined : onClose}
      unstyled
      closeOnBackdrop={!submitting}
      labelledBy={titleId}
      className="max-h-[calc(100dvh-2rem)] w-[min(28rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl bg-white p-6 text-ink shadow-popover sm:p-7"
    >
      <div className="flex flex-col gap-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            {phase.kind === "confirmed" ? <CheckIcon tone="success" className="mt-0.5 size-7" /> : null}
            <div className="flex flex-col gap-1">
              <h2 id={titleId} className="font-display text-2xl text-ink">
                {heading}
              </h2>
              <p className="text-sm text-subtle">{subtitle}</p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="md"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close"
            className="-mr-2 -mt-1 size-10 shrink-0 p-0! text-subtle"
          >
            <Icon name="close" className="size-5" />
          </Button>
        </div>

        {phase.kind === "confirmed" ? (
          <>
            <dl className="divide-y divide-line rounded-xl border border-line px-4">
              {[
                { label: "Reference", value: `#${phase.confirmation.reference}` },
                { label: "Service", value: phase.confirmation.serviceName },
                { label: "Date", value: phase.confirmation.dateLabel },
                { label: "Time", value: phase.confirmation.timeLabel },
                { label: "Staff", value: phase.confirmation.assignedStaffName },
                ...(phase.confirmation.checkInCode
                  ? [{ label: "Check-in code", value: phase.confirmation.checkInCode }]
                  : []),
              ].map((row) => (
                <div key={row.label} className="flex items-start justify-between gap-4 py-3">
                  <dt className="text-sm text-subtle">{row.label}</dt>
                  <dd className="min-w-0 break-all text-right text-sm font-semibold text-ink">{row.value}</dd>
                </div>
              ))}
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-sm font-semibold text-ink">Total</dt>
                <dd className="text-base font-bold text-ink">{phase.confirmation.totalPrice}</dd>
              </div>
            </dl>
            <Button variant="brand" size="dialog" onClick={onClose} className="w-full">
              Done
            </Button>
          </>
        ) : (
          <>
            <dl className="divide-y divide-line rounded-xl border border-line px-4">
              {summaryRows(activeSummary).map((row) => (
                <div key={row.label} className="flex items-start justify-between gap-4 py-3">
                  <dt className="text-sm text-subtle">{row.label}</dt>
                  <dd className="min-w-0 text-right text-sm font-semibold text-ink">{row.value}</dd>
                </div>
              ))}
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-sm font-semibold text-ink">Total</dt>
                <dd className="text-base font-bold text-ink">{activeSummary.totalPrice}</dd>
              </div>
            </dl>

            {phase.kind === "checking" ? (
              <>
                <div className="flex items-center gap-2.5 rounded-lg bg-mist px-3 py-3 text-sm text-body">
                  <Spinner className="size-4 text-burnt" />
                  <span>Checking live availability…</span>
                </div>
                <div className="flex flex-col-reverse gap-3 sm:flex-row">
                  <Button variant="brand-outline" size="dialog" onClick={onEdit} className="w-full sm:flex-1">
                    Edit details
                  </Button>
                  <Button variant="brand" size="dialog" disabled className="w-full sm:flex-1">
                    Checking…
                  </Button>
                </div>
              </>
            ) : phase.kind === "error" ? (
              <>
                <p role="alert" className="rounded-lg border border-danger/30 bg-danger-bg px-3 py-2.5 text-sm text-danger-text">
                  {phase.message}
                </p>
                <div className="flex flex-col-reverse gap-3 sm:flex-row">
                  <Button variant="brand-outline" size="dialog" onClick={onEdit} className="w-full sm:flex-1">
                    Edit details
                  </Button>
                  <Button variant="brand" size="dialog" onClick={() => void runPreview(draft)} className="w-full sm:flex-1">
                    Try again
                  </Button>
                </div>
              </>
            ) : phase.kind === "unavailable" ? (
              <>
                <p role="alert" className="rounded-lg border border-danger/30 bg-danger-bg px-3 py-2.5 text-sm text-danger-text">
                  {phase.message}
                </p>
                {phase.alternatives.length > 0 ? (
                  <div className="flex flex-col gap-2">
                    <p className="text-xs font-semibold text-ink">Next open times</p>
                    <div className="flex flex-wrap gap-2">
                      {phase.alternatives.map((option) => (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => onSelectAlternative(option)}
                          className={buttonClasses({
                            variant: "brand-outline",
                            size: "sm",
                            className: "rounded-full! bg-white",
                          })}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
                <div className="flex flex-col-reverse gap-3 sm:flex-row">
                  <Button variant="brand-outline" size="dialog" onClick={onClose} className="w-full sm:flex-1">
                    Close
                  </Button>
                  <Button variant="brand" size="dialog" onClick={onEdit} className="w-full sm:flex-1">
                    Edit details
                  </Button>
                </div>
              </>
            ) : (
              <form onSubmit={handleConfirmSubmit} className="flex flex-col gap-4" noValidate>
                <div className="flex flex-col gap-1 rounded-lg bg-mist px-3 py-2.5 text-xs text-body">
                  <p className="flex gap-2">
                    <Icon name="clock" className="mt-px size-4 shrink-0 text-subtle" />
                    <span>
                      {phase.preview.autoConfirm
                        ? "Your appointment is confirmed immediately once you confirm."
                        : "Your preferred time is confirmed by the team once you finish booking."}
                    </span>
                  </p>
                  {phase.preview.cancellationPolicyNotes ? (
                    <p className="pl-6 text-subtle">{phase.preview.cancellationPolicyNotes}</p>
                  ) : null}
                </div>

                {!phase.preview.requiresContactFields.name &&
                !phase.preview.requiresContactFields.email &&
                signedInContact ? (
                  <p className="rounded-lg border border-hairline bg-mist/60 px-3 py-2 text-xs text-body">
                    Booking as <span className="font-semibold text-ink">{signedInContact.name}</span> ({signedInContact.email})
                  </p>
                ) : (
                  <>
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor={nameId} className="text-xs font-semibold text-ink">
                        Full name
                      </label>
                      <input
                        id={nameId}
                        name="customerName"
                        type="text"
                        autoComplete="name"
                        required
                        maxLength={120}
                        value={customerName}
                        onChange={(event) => {
                          setCustomerName(event.target.value);
                          clearFieldError("customerName");
                        }}
                        aria-invalid={Boolean(fieldErrors.customerName)}
                        placeholder="Juan Dela Cruz"
                        className={inputClasses(Boolean(fieldErrors.customerName))}
                      />
                      {fieldErrors.customerName ? (
                        <p className="text-xs text-danger-text">{fieldErrors.customerName}</p>
                      ) : null}
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label htmlFor={emailId} className="text-xs font-semibold text-ink">
                        Email address
                      </label>
                      <input
                        id={emailId}
                        name="customerEmail"
                        type="email"
                        autoComplete="email"
                        required
                        maxLength={200}
                        value={customerEmail}
                        onChange={(event) => {
                          setCustomerEmail(event.target.value);
                          clearFieldError("customerEmail");
                        }}
                        aria-invalid={Boolean(fieldErrors.customerEmail)}
                        placeholder="you@example.com"
                        className={inputClasses(Boolean(fieldErrors.customerEmail))}
                      />
                      {fieldErrors.customerEmail ? (
                        <p className="text-xs text-danger-text">{fieldErrors.customerEmail}</p>
                      ) : null}
                    </div>
                  </>
                )}

                <div className="flex flex-col gap-1.5">
                  <label htmlFor={phoneId} className="text-xs font-semibold text-ink">
                    Phone number
                  </label>
                  <input
                    id={phoneId}
                    name="customerPhone"
                    type="tel"
                    autoComplete="tel"
                    required
                    maxLength={30}
                    value={customerPhone}
                    onChange={(event) => {
                      setCustomerPhone(event.target.value);
                      clearFieldError("customerPhone");
                    }}
                    aria-invalid={Boolean(fieldErrors.customerPhone)}
                    placeholder="+63 917 123 4567"
                    className={inputClasses(Boolean(fieldErrors.customerPhone))}
                  />
                  {fieldErrors.customerPhone ? (
                    <p className="text-xs text-danger-text">{fieldErrors.customerPhone}</p>
                  ) : null}
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor={notesId} className="text-xs font-semibold text-ink">
                    Notes (optional)
                  </label>
                  <textarea
                    id={notesId}
                    name="notes"
                    rows={2}
                    maxLength={500}
                    value={notes}
                    onChange={(event) => {
                      setNotes(event.target.value);
                      clearFieldError("notes");
                    }}
                    aria-invalid={Boolean(fieldErrors.notes)}
                    placeholder="Any preferences or special requests"
                    className={inputClasses(Boolean(fieldErrors.notes), true)}
                  />
                  {fieldErrors.notes ? <p className="text-xs text-danger-text">{fieldErrors.notes}</p> : null}
                </div>

                {submitError ? (
                  <p role="alert" className="rounded-lg border border-danger/30 bg-danger-bg px-3 py-2.5 text-sm text-danger-text">
                    {submitError}
                  </p>
                ) : null}

                <div className="flex flex-col-reverse gap-3 sm:flex-row">
                  <Button
                    variant="brand-outline"
                    size="dialog"
                    disabled={submitting}
                    onClick={onEdit}
                    className="w-full sm:flex-1"
                  >
                    Edit details
                  </Button>
                  <Button type="submit" variant="brand" size="dialog" disabled={submitting} className="w-full sm:flex-1">
                    {submitting ? "Confirming…" : "Confirm booking"}
                  </Button>
                </div>
              </form>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
