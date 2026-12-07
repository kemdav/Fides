import type { JSX, ReactNode } from "react";
import { Icon } from "@/components/admin/icon";
import { StatusPill, type PillTone } from "@/components/admin/primitives";
import { AccountPreviewDialog } from "@/components/merchant/account/account-preview-dialog";
import { Button } from "@/components/ui";
import { MANILA_TIMEZONE } from "@/lib/date-utils";

type DocumentDate = { label: "Uploaded" | "Updated"; value: string };

export type VerificationDocumentDisplay = {
  title: string;
  hint: string;
  status: { label: string; tone: PillTone };
  fileName?: string | null;
  date?: DocumentDate | null;
  rejectionReason?: string | null;
};

const documentDate = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: MANILA_TIMEZONE });

function DocumentTime({ value }: { value: string }): JSX.Element {
  return <time dateTime={value}>{documentDate.format(new Date(value))}</time>;
}

export function VerificationDocumentItem({ document, actions, children }: {
  document: VerificationDocumentDisplay;
  actions?: ReactNode;
  children?: ReactNode;
}): JSX.Element {
  const { title, status, hint, fileName, date, rejectionReason } = document;

  return (
    <li className="grid grid-cols-[2.25rem_minmax(0,1fr)] items-start gap-x-3 gap-y-2 py-4 first:pt-0 last:pb-0 @min-[36rem]:grid-cols-[2.25rem_minmax(0,1fr)_auto]">
      <span className="grid size-9 place-items-center rounded-lg bg-brand-tint text-burnt-dark">
        <Icon name="document" className="size-5" />
      </span>
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h3 className="min-w-0 wrap-anywhere text-sm font-semibold text-ink">{title}</h3>
          <StatusPill tone={status.tone} className="rounded-full!">{status.label}</StatusPill>
        </div>
        <p className="text-xs/5 text-muted">{hint}</p>
        {fileName && (
          <p className="flex flex-wrap items-baseline gap-x-1.5 text-xs/5 text-muted">
            <span className="min-w-0 wrap-anywhere font-semibold text-body">{fileName}</span>
            {date && <span><span aria-hidden="true">· </span>{date.label} <DocumentTime value={date.value} /></span>}
          </p>
        )}
        {rejectionReason && (
          <p className="wrap-anywhere text-xs/5 font-semibold text-danger-text">Reason: {rejectionReason}</p>
        )}
      </div>
      {actions && (
        <div className="col-start-2 flex flex-wrap items-center gap-1 @min-[36rem]:col-start-3 @min-[36rem]:self-center">
          {actions}
        </div>
      )}
      {children}
    </li>
  );
}

export function VerificationDocumentDetails({ document, note, onClose }: {
  document: VerificationDocumentDisplay;
  note: string;
  onClose: () => void;
}): JSX.Element {
  const { title, fileName, status, date } = document;

  return (
    <AccountPreviewDialog title="Document Details" context={title} onClose={onClose}
      actions={<Button variant="secondary" onClick={onClose}>Close</Button>}>
      <dl className="grid gap-4 sm:grid-cols-2">
        <div className="min-w-0">
          <dt className="text-xs text-muted">File name</dt>
          <dd className="mt-1 wrap-anywhere text-sm font-semibold">{fileName ?? "Unavailable"}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Status</dt>
          <dd className="mt-1"><StatusPill tone={status.tone} className="rounded-full!">{status.label}</StatusPill></dd>
        </div>
        {date && (
          <div>
            <dt className="text-xs text-muted">{date.label === "Uploaded" ? "Upload date" : "Updated"}</dt>
            <dd className="mt-1 text-sm font-semibold"><DocumentTime value={date.value} /></dd>
          </div>
        )}
      </dl>
      <p className="rounded-lg bg-mist p-3 text-sm text-muted">{note}</p>
    </AccountPreviewDialog>
  );
}
