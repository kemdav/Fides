"use client";

import { useEffect, useId, useState, type FormEvent, type ReactNode } from "react";
import { documentLinkAction } from "@/app/actions/admin";
import { MAX_REQUESTED_DOCUMENTS, REASON_MAX, REASON_MIN } from "@/features/admin/schema";
import { LINK_DAYS } from "@/features/application-updates/constants";
import { BUSINESS_FIELDS } from "@/features/application-updates/fields";
import type { DocumentLink } from "@/lib/applications/service";
import { ALL_DOCUMENTS, OTHER_DOCUMENT_KEY, OTHER_LABEL_MAX, OTHER_LABEL_MIN } from "@/lib/registration/options";
import { cn } from "@/lib/utils";
import { Icon } from "./icon";
import { AssetImage } from "./asset-icon";
import { Button, buttonClasses } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { SelectField } from "@/components/ui/select-field";

export const DIALOG_TITLE_ID = "admin-dialog-title";

/** spread on the shared Modal: the admin cards draw their own surface and title, so the dialog itself is bare */
export const adminDialog = {
  unstyled: true,
  labelledBy: DIALOG_TITLE_ID,
  className: "max-h-[calc(100dvh-2rem)] overflow-visible bg-transparent p-0 text-ink",
} as const;

export const dialogSurface =
  "max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-[10px] bg-white shadow-card";

export function ConfirmationCard({
  icon,
  title,
  children,
}: {
  icon: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className={cn(dialogSurface, "flex flex-col items-center gap-4 px-4 py-6 sm:px-6 sm:py-8")}>
      <AssetImage name={icon} width={56} height={56} />
      <div className="flex w-full flex-col gap-4">
        <h2 id={DIALOG_TITLE_ID} className="text-center text-xl font-semibold leading-6">
          {title}
        </h2>
        {children}
      </div>
    </div>
  );
}

export function FormCard({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className={cn(dialogSurface, "flex flex-col gap-4 p-4 sm:p-6")}>
      <div className="flex items-center justify-between gap-3">
        <h2 id={DIALOG_TITLE_ID} className="text-lg font-semibold leading-[27px]">
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="flex size-5 items-center justify-center rounded text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burnt/40"
        >
          <Icon name="close" className="size-5" />
        </button>
      </div>
      {children}
    </div>
  );
}

function DialogError({ message }: { message: string | null }) {
  return message ? (
    <p role="alert" className="rounded-lg bg-danger-bg p-3 text-center text-xs leading-[18px] text-danger-dark">
      {message}
    </p>
  ) : null;
}

export function ApproveDialog({
  business,
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  business: string;
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <ConfirmationCard icon="status-info" title="Approve business?">
      <p className="text-center text-sm leading-[21px] text-muted">
        Approving {business} creates their account with a free trial and emails them. Their website stays unpublished
        until they publish it.
      </p>
      <DialogError message={error} />
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button size="form" variant="secondary" className="min-w-[100px]" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button size="form" variant="brand" onClick={onConfirm} className="min-w-[147px]" disabled={busy} autoFocus>
          {busy ? "Approving…" : "Confirm approval"}
        </Button>
      </div>
    </ConfirmationCard>
  );
}

export function RejectDialog({
  business,
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  business: string;
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}) {
  const fieldId = useId();
  const errorId = useId();
  const [reason, setReason] = useState("");
  const [showError, setShowError] = useState(false);
  const trimmed = reason.trim();
  const valid = trimmed.length >= REASON_MIN && trimmed.length <= REASON_MAX;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!valid) {
      setShowError(true);
      return;
    }
    onConfirm(trimmed);
  }

  return (
    <form onSubmit={submit} noValidate>
      <ConfirmationCard icon="status-danger" title="Reject submission">
        <p className="text-center text-sm leading-[21px] text-muted">
          {business} is emailed this reason, then their documents and login are permanently deleted so they can apply
          again. A short record of the rejection is kept.
        </p>
        <label htmlFor={fieldId} className="text-sm leading-5">
          Rejection reason<span className="text-danger">*</span>
        </label>
        <textarea
          id={fieldId}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          maxLength={REASON_MAX}
          rows={3}
          autoFocus
          disabled={busy}
          aria-invalid={showError && !valid}
          aria-describedby={errorId}
          placeholder="Explain why this submission is rejected"
          className={inputClasses(showError && !valid, true)}
        />
        <p
          id={errorId}
          role={showError && !valid ? "alert" : undefined}
          className={cn("text-center text-xs leading-[18px]", showError && !valid ? "text-danger" : "text-muted")}
        >
          {showError && !valid
            ? `Enter a clear reason between ${REASON_MIN} and ${REASON_MAX} characters before recording the decision.`
            : "Reason required · Sent to the applicant"}
        </p>
        <DialogError message={error} />
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button size="form" variant="secondary" className="min-w-[100px]" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button size="form" variant="danger" type="submit" className="min-w-[147px]" disabled={busy}>
            {busy ? "Rejecting…" : "Confirm rejection"}
          </Button>
        </div>
      </ConfirmationCard>
    </form>
  );
}

/** the dropdown choice that opens a box for a document the catalog does not have */
const SPECIFY = "specify";

export function RequestChangesDialog({
  business,
  documents,
  busy,
  error,
  onClose,
  onSend,
}: {
  business: string;
  documents: { key: string; label: string; missing: boolean }[];
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onSend: (documentKeys: string[], businessFields: string[], note: string, otherDocument: string) => void;
}) {
  const noteId = useId();
  const errorId = useId();
  const [selected, setSelected] = useState<string[]>(() => documents.filter((item) => item.missing).map((item) => item.key));
  const [fields, setFields] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [showError, setShowError] = useState(false);
  // documents outside this business type's list, added by the administrator
  const [extras, setExtras] = useState<{ key: string; label: string; missing: boolean }[]>([]);
  const extraId = useId();
  const otherId = useId();
  const [other, setOther] = useState("");
  const [shortName, setShortName] = useState(false);
  const [specifying, setSpecifying] = useState(false);
  const typed = specifying ? other.trim() : "";
  const listed = [...documents, ...extras];
  const others = ALL_DOCUMENTS.filter(({ key }) => !listed.some((item) => item.key === key))
    .map(({ key, title }) => ({ value: String(key), label: title }))
    .sort((a, b) => a.label.localeCompare(b.label));
  const tooMany = new Set([...selected, ...(typed ? [OTHER_DOCUMENT_KEY] : [])]).size > MAX_REQUESTED_DOCUMENTS;
  // one file is kept per slot, so a new typed document takes the place of an earlier one
  const replaced = typed ? documents.find((item) => item.key === OTHER_DOCUMENT_KEY) : undefined;

  function specify(on: boolean): void {
    setSpecifying(on);
    setOther("");
    setShortName(false);
    setShowError(false);
  }

  function addDocument(key: string): void {
    if (key === SPECIFY) {
      specify(true);
      return;
    }
    const found = others.find((option) => option.value === key);
    if (!found) return;
    setExtras((current) => [...current, { key, label: found.label, missing: false }]);
    setSelected((current) => [...current, key]);
    setShowError(false);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!selected.length && !fields.length && !specifying) {
      setShowError(true);
      return;
    }
    if (specifying && typed.length < OTHER_LABEL_MIN) {
      setShortName(true);
      return;
    }
    if (tooMany) return;
    onSend(selected, fields, note.trim(), typed);
  }

  return (
    <form onSubmit={submit} noValidate>
      <FormCard title="Request changes" onClose={onClose}>
        <p className="text-sm leading-[21px] text-muted">
          {business} is emailed a private link to upload these documents and correct these details. The link works once and expires in {LINK_DAYS} days.
        </p>
        <fieldset aria-describedby={showError ? errorId : undefined} className="flex flex-col gap-1">
          <legend className="mb-2 text-sm leading-[1.5] text-muted">Documents to upload</legend>
          {listed.map((item) => (
            <Checkbox
              key={item.key}
              checked={selected.includes(item.key)}
              onChange={(checked) => {
                setSelected((current) => (checked ? [...current, item.key] : current.filter((key) => key !== item.key)));
                setShowError(false);
              }}
              label={<span className="text-muted">{item.missing ? `${item.label} (not uploaded)` : item.label}</span>}
              className="w-full gap-3 py-1"
            />
          ))}
        </fieldset>
        <div className="flex flex-col gap-2">
          <label htmlFor={extraId} className="text-sm leading-[1.5] text-muted">
            Ask for another document
          </label>
          <SelectField
            id={extraId}
            value=""
            options={specifying ? others : [{ value: SPECIFY, label: "Not in the list (specify)" }, ...others]}
            onChange={addDocument}
            placeholder="Choose a document"
            floating
            disabled={busy}
          />
          {specifying ? (
            <>
              <label htmlFor={otherId} className="mt-2 text-sm leading-[1.5] text-muted">
                Specify the document
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  id={otherId}
                  autoFocus
                  value={other}
                  onChange={(event) => {
                    setOther(event.target.value);
                    setShortName(false);
                  }}
                  maxLength={OTHER_LABEL_MAX}
                  disabled={busy}
                  aria-invalid={shortName}
                  placeholder="For example: Pet grooming permit"
                  className={cn(inputClasses(shortName), "min-w-0 flex-1")}
                />
                <Button variant="ghost" size="md" aria-label="Remove the specified document" onClick={() => specify(false)} disabled={busy}>
                  Remove
                </Button>
              </div>
              {shortName ? (
                <p role="alert" className="text-xs leading-[18px] text-danger">
                  Use at least {OTHER_LABEL_MIN} characters.
                </p>
              ) : null}
              {replaced ? <p className="break-words text-xs leading-[18px] text-warn-fg">This replaces the uploaded {replaced.label}.</p> : null}
            </>
          ) : null}
          {tooMany ? (
            <p role="alert" className="text-xs leading-[18px] text-danger">
              Select {MAX_REQUESTED_DOCUMENTS} documents or fewer.
            </p>
          ) : null}
        </div>
        <fieldset aria-describedby={showError ? errorId : undefined} className="flex flex-col gap-1">
          <legend className="mb-2 text-sm leading-[1.5] text-muted">Business details to correct</legend>
          {BUSINESS_FIELDS.map((field) => (
            <Checkbox
              key={field.key}
              checked={fields.includes(field.key)}
              onChange={(checked) => {
                setFields((current) => (checked ? [...current, field.key] : current.filter((key) => key !== field.key)));
                setShowError(false);
              }}
              label={<span className="text-muted">{field.label}</span>}
              className="w-full gap-3 py-1"
            />
          ))}
          {showError ? (
            <p id={errorId} role="alert" className="text-xs leading-[18px] text-danger">
              Select at least one document or business detail before sending the request.
            </p>
          ) : null}
        </fieldset>
        <div className="flex flex-col gap-2">
          <label htmlFor={noteId} className="text-sm leading-[1.5] text-muted">
            Message to the applicant (optional)
          </label>
          <textarea
            id={noteId}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={REASON_MAX}
            rows={3}
            disabled={busy}
            placeholder="For example: the permit is expired"
            className={inputClasses(false, true)}
          />
        </div>
        <DialogError message={error} />
        <div className="flex flex-wrap items-center justify-end gap-[10px]">
          <Button size="form" variant="secondary" className="min-w-[100px]" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button size="form" variant="brand" type="submit" className="min-w-[119px]" disabled={busy}>
            {busy ? "Sending…" : "Send request"}
          </Button>
        </div>
      </FormCard>
    </form>
  );
}

export function DocumentDialog({
  documentId,
  label,
  business,
  onClose,
}: {
  documentId: string;
  label: string;
  business: string;
  onClose: () => void;
}) {
  const [link, setLink] = useState<DocumentLink | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    let active = true;
    void documentLinkAction({ documentId, download: false }).then(
      (result) => {
        if (!active) return;
        if (result.ok) setLink(result.value);
        else setError(result.error);
      },
      () => {
        if (active) setError("The document could not be opened. Check your connection and try again.");
      }
    );
    return () => {
      active = false;
    };
  }, [documentId]);

  async function download() {
    setDownloading(true);
    setError(null);
    const result = await documentLinkAction({ documentId, download: true }).catch(() => null);
    setDownloading(false);
    if (!result?.ok) {
      setError(result?.error ?? "The download did not start. Check your connection and try again.");
      return;
    }
    window.location.assign(result.value.url);
  }

  return (
    <FormCard title={label} onClose={onClose}>
      <p className="break-words text-sm leading-[21px] text-muted">
        {business}
        {link ? ` · ${link.fileName}` : ""}
      </p>
      <DialogError message={error} />
      <div className="flex h-[min(60dvh,520px)] items-center justify-center overflow-hidden rounded-[10px] border border-line bg-mist text-sm">
        {!link ? (
          <p role="status">{error ? "No preview available." : "Opening document…"}</p>
        ) : link.mimeType.startsWith("image/") ? (
          // a short-lived private link: the image optimiser must not fetch or cache it
          // eslint-disable-next-line @next/next/no-img-element
          <img src={link.url} alt={`${label} for ${business}`} className="max-h-full max-w-full object-contain" />
        ) : (
          <iframe src={link.url} title={`${label} for ${business}`} className="size-full bg-white" />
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
          Done reviewing
        </Button>
      </div>
    </FormCard>
  );
}

export function ResultDialog({
  title,
  message,
  onDone,
}: {
  title: string;
  message: string;
  onDone: () => void;
}) {
  return (
    <ConfirmationCard icon="status-success" title={title}>
      <p className="text-center text-sm leading-[21px]">{message}</p>
      <div className="flex justify-center">
        <Button variant="brand" size="formLg" className="min-w-[147px]" onClick={onDone} autoFocus>
          Done
        </Button>
      </div>
    </ConfirmationCard>
  );
}
