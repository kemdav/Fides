"use client";

import { useEffect, useId, useState, type FormEvent, type ReactNode } from "react";
import { receiptLinkAction } from "@/app/actions/admin";
import { Button, buttonClasses } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/input";
import { REASON_MAX, REASON_MIN } from "@/features/admin/schema";
import { balanceCents, formatCents, kindLabels, type InvoiceItem, type ProofItem } from "@/features/billing/admin/model";
import type { ReceiptLink } from "@/features/billing/admin/service";
import { formatDay } from "@/features/tenants/model";
import { manilaDateKey } from "@/lib/manila";
import { cn } from "@/lib/utils";
import { ConfirmationCard, FormCard } from "./verification-dialogs";

function DialogError({ message }: { message: string | null }) {
  return message ? (
    <p role="alert" className="rounded-lg bg-danger-bg p-3 text-center text-xs leading-[18px] text-danger-dark">
      {message}
    </p>
  ) : null;
}

function Facts({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-lg bg-mist p-3 text-sm leading-5">
      {items.map((item) => (
        <div key={item.label} className="min-w-0">
          <dt className="text-xs leading-[18px] text-subtle">{item.label}</dt>
          <dd className="break-words font-semibold">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function ReasonField({ label, hint, value, onChange, invalid, disabled }: { label: string; hint: string; value: string; onChange: (value: string) => void; invalid: boolean; disabled: boolean }) {
  const id = useId();
  const noteId = useId();
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-semibold leading-6">
        {label} <span className="text-danger">*</span>
      </label>
      <textarea
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={REASON_MAX}
        rows={3}
        disabled={disabled}
        aria-invalid={invalid}
        aria-describedby={noteId}
        className={inputClasses(invalid, true)}
      />
      <p id={noteId} role={invalid ? "alert" : undefined} className={cn("text-xs leading-[18px]", invalid ? "text-danger" : "text-muted")}>
        {invalid ? `Enter a clear reason between ${REASON_MIN} and ${REASON_MAX} characters.` : hint}
      </p>
    </div>
  );
}

function validReason(value: string): boolean {
  const length = value.trim().length;
  return length >= REASON_MIN && length <= REASON_MAX;
}

function Footer({ busy, onCancel, confirm, tone = "brand", pending }: { busy: boolean; onCancel: () => void; confirm: string; tone?: "brand" | "danger"; pending: string }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-[10px]">
      <Button size="form" variant="secondary" className="min-w-[100px]" onClick={onCancel} disabled={busy}>
        Cancel
      </Button>
      <Button size="form" variant={tone} type="submit" className="min-w-[147px]" disabled={busy}>
        {busy ? pending : confirm}
      </Button>
    </div>
  );
}

type Common = { busy: boolean; error: string | null; onClose: () => void };

export function VerifyDialog({ proof, busy, error, onClose, onConfirm }: Common & { proof: ProofItem; onConfirm: (amountCents: number) => void }) {
  const owed = balanceCents({ totalCents: proof.invoiceTotalCents, paidCents: proof.invoicePaidCents });
  const [amount, setAmount] = useState(String(Math.min(proof.amountCents, owed) / 100));
  const [touched, setTouched] = useState(false);
  const id = useId();
  const noteId = useId();
  const cents = Math.round(Number(amount) * 100);
  const problem = !Number.isFinite(cents) || cents < 1 ? "Enter the amount you received." : cents > owed ? `That is more than the ${formatCents(owed)} still owed.` : null;

  function submit(event: FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (!problem) onConfirm(cents);
  }

  return (
    <form onSubmit={submit} noValidate>
      <FormCard title="Verify payment" onClose={onClose}>
        <p className="text-sm leading-[21px] text-muted">
          Check the receipt and your bank account, then confirm the amount that actually arrived. A full payment activates the plan and lifts any billing restriction.
        </p>
        <Facts
          items={[
            { label: "Business", value: proof.business },
            { label: "Invoice", value: proof.invoiceNumber },
            { label: "Still owed", value: formatCents(owed) },
            { label: "Business says it sent", value: formatCents(proof.amountCents) },
            { label: "Bank reference", value: proof.reference },
            { label: "Transfer date", value: formatDay(proof.transferDate) },
          ]}
        />
        <div className="flex flex-col gap-2">
          <label htmlFor={id} className="text-sm font-semibold leading-6">
            Amount received (PHP) <span className="text-danger">*</span>
          </label>
          <input
            id={id}
            inputMode="decimal"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            disabled={busy}
            aria-invalid={touched && problem !== null}
            aria-describedby={noteId}
            className={inputClasses(touched && problem !== null)}
          />
          <p id={noteId} role={touched && problem ? "alert" : undefined} className={cn("text-xs leading-[18px]", touched && problem ? "text-danger" : "text-muted")}>
            {touched && problem ? problem : "Less than the amount owed records a partial payment."}
          </p>
        </div>
        <DialogError message={error} />
        <Footer busy={busy} onCancel={onClose} confirm="Verify payment" pending="Verifying…" />
      </FormCard>
    </form>
  );
}

export function RejectPaymentDialog({ proof, busy, error, onClose, onConfirm }: Common & { proof: ProofItem; onConfirm: (reason: string) => void }) {
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);
  function submit(event: FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (validReason(reason)) onConfirm(reason.trim());
  }
  return (
    <form onSubmit={submit} noValidate>
      <ConfirmationCard icon="status-danger" title="Reject payment">
        <p className="text-center text-sm leading-[21px] text-muted">
          {proof.business} sees this reason on invoice {proof.invoiceNumber} and can send a new proof.
        </p>
        <ReasonField label="Reason" hint="Reason required · Shown to the business" value={reason} onChange={setReason} invalid={touched && !validReason(reason)} disabled={busy} />
        <DialogError message={error} />
        <Footer busy={busy} onCancel={onClose} confirm="Reject payment" pending="Rejecting…" tone="danger" />
      </ConfirmationCard>
    </form>
  );
}

export function VoidInvoiceDialog({ invoice, busy, error, onClose, onConfirm }: Common & { invoice: InvoiceItem; onConfirm: (reason: string) => void }) {
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);
  function submit(event: FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (validReason(reason)) onConfirm(reason.trim());
  }
  return (
    <form onSubmit={submit} noValidate>
      <ConfirmationCard icon="status-danger" title="Void invoice?">
        <p className="text-center text-sm leading-[21px] text-muted">
          Invoice {invoice.number} for {invoice.business} stops counting as owed. This cannot be undone. An invoice with verified payments cannot be voided.
        </p>
        <ReasonField label="Reason" hint="Reason required · Stored in the activity log" value={reason} onChange={setReason} invalid={touched && !validReason(reason)} disabled={busy} />
        <DialogError message={error} />
        <Footer busy={busy} onCancel={onClose} confirm="Void invoice" pending="Voiding…" tone="danger" />
      </ConfirmationCard>
    </form>
  );
}

export function ExtendDueDialog({ invoice, now, busy, error, onClose, onConfirm }: Common & { invoice: InvoiceItem; now: string; onConfirm: (dueDate: string, reason: string) => void }) {
  const dateId = useId();
  const dateNote = useId();
  const current = manilaDateKey(invoice.dueAt);
  const earliest = current > manilaDateKey(now) ? current : manilaDateKey(now);
  const [date, setDate] = useState("");
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);
  const dateInvalid = touched && (!date || date <= current);
  function submit(event: FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (date && date > current && validReason(reason)) onConfirm(date, reason.trim());
  }
  return (
    <form onSubmit={submit} noValidate>
      <FormCard title="Extend due date" onClose={onClose}>
        <p className="text-sm leading-[21px] text-muted">
          {invoice.business} gets until the end of the new day before this {kindLabels[invoice.kind].toLowerCase()} invoice counts as late. Automatic restriction follows 7 days after the new due date.
        </p>
        <Facts items={[{ label: "Invoice", value: invoice.number }, { label: "Due now", value: formatDay(invoice.dueAt) }]} />
        <div className="flex flex-col gap-2">
          <label htmlFor={dateId} className="text-sm font-semibold leading-6">
            New due date <span className="text-danger">*</span>
          </label>
          <input id={dateId} type="date" min={earliest} value={date} onChange={(event) => setDate(event.target.value)} disabled={busy} aria-invalid={dateInvalid} aria-describedby={dateNote} className={inputClasses(dateInvalid)} />
          <p id={dateNote} role={dateInvalid ? "alert" : undefined} className={cn("text-xs leading-[18px]", dateInvalid ? "text-danger" : "text-muted")}>
            {dateInvalid ? "Choose a date after the current due date." : "Must be later than the current due date."}
          </p>
        </div>
        <ReasonField label="Reason" hint="Reason required · Stored in the activity log" value={reason} onChange={setReason} invalid={touched && !validReason(reason)} disabled={busy} />
        <DialogError message={error} />
        <Footer busy={busy} onCancel={onClose} confirm="Extend due date" pending="Saving…" />
      </FormCard>
    </form>
  );
}

export function ReceiptDialog({ proof, onClose }: { proof: ProofItem; onClose: () => void }) {
  const [link, setLink] = useState<ReceiptLink | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    let active = true;
    void receiptLinkAction({ submissionId: proof.id, download: false }).then(
      (result) => {
        if (!active) return;
        if (result.ok) setLink(result.value);
        else setError(result.error);
      },
      () => {
        if (active) setError("The receipt could not be opened. Check your connection and try again.");
      }
    );
    return () => {
      active = false;
    };
  }, [proof.id]);

  async function download() {
    setDownloading(true);
    setError(null);
    const result = await receiptLinkAction({ submissionId: proof.id, download: true }).catch(() => null);
    setDownloading(false);
    if (!result?.ok) {
      setError(result?.error ?? "The download did not start. Check your connection and try again.");
      return;
    }
    window.location.assign(result.value.url);
  }

  return (
    <FormCard title="Proof of payment" onClose={onClose}>
      <p className="break-words text-sm leading-[21px] text-muted">
        {proof.business} · {proof.invoiceNumber} · {formatCents(proof.amountCents)}
        {link ? ` · ${link.fileName}` : ""}
      </p>
      <DialogError message={error} />
      <div className="flex h-[min(60dvh,520px)] items-center justify-center overflow-hidden rounded-[10px] border border-line bg-mist text-sm">
        {!link ? (
          <p role="status">{error ? "No preview available." : "Opening receipt…"}</p>
        ) : link.mimeType.startsWith("image/") ? (
          // a short-lived private link: the image optimiser must not fetch or cache it
          // eslint-disable-next-line @next/next/no-img-element
          <img src={link.url} alt={`Receipt from ${proof.business}`} className="max-h-full max-w-full object-contain" />
        ) : (
          <iframe src={link.url} title={`Receipt from ${proof.business}`} className="size-full bg-white" />
        )}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-[10px]">
        {link ? (
          <>
            <a href={link.url} target="_blank" rel="noopener noreferrer" className={buttonClasses({ variant: "secondary", size: "form" })}>
              Open in new tab
            </a>
            <Button size="form" variant="secondary" onClick={() => void download()} disabled={downloading}>
              {downloading ? "Preparing…" : "Download"}
            </Button>
          </>
        ) : null}
        <Button size="form" variant="brand" className="min-w-[135px]" onClick={onClose}>
          Done
        </Button>
      </div>
    </FormCard>
  );
}
