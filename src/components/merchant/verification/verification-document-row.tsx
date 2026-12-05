"use client";

import { useId, useRef, useState, type JSX } from "react";
import { Icon } from "@/components/admin/icon";
import { StatusPill, type PillTone } from "@/components/admin/primitives";
import { AccountPreviewDialog, useAccountPreviewDialog } from "@/components/merchant/account/account-preview-dialog";
import { Button } from "@/components/ui";
import { STATUS_LABELS, VERIFICATION_FILE_LIMITS, type DocumentStatus, type DocumentView } from "@/features/business-verification/model";
import { MANILA_TIMEZONE } from "@/lib/date-utils";
import { cn } from "@/lib/utils";
import { uploadVerificationDocument } from "./upload-verification-document";

const TONES: Record<DocumentStatus, PillTone> = {
  not_submitted: "neutral",
  pending: "warning",
  approved: "success",
  rejected: "danger",
};

const documentDate = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: MANILA_TIMEZONE });
const acceptedFiles = VERIFICATION_FILE_LIMITS.types.join(",");
const maxMb = VERIFICATION_FILE_LIMITS.bytes / (1024 * 1024);

export function VerificationDocumentRow({
  tenantId,
  document,
  canManage,
  onUploaded,
}: {
  tenantId: string;
  document: DocumentView;
  canManage: boolean;
  onUploaded: (message: string) => void;
}): JSX.Element {
  const input = useRef<HTMLInputElement>(null);
  const formatsId = useId();
  const { dialog, open, close } = useAccountPreviewDialog<"upload" | "preview">();
  const [selected, setSelected] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const uploading = progress !== null;
  const replacing = document.status !== "not_submitted";
  const uploadLabel = replacing ? "Replace" : "Upload";
  const statusLabel = document.status === "approved" ? "Verified" : STATUS_LABELS[document.status];
  const status = <StatusPill tone={TONES[document.status]} className="rounded-full!">{statusLabel}</StatusPill>;
  const dateLabel = document.status === "pending" ? "Uploaded" : "Updated";
  const date = document.updatedAt ? (
    <time dateTime={document.updatedAt}>{documentDate.format(new Date(document.updatedAt))}</time>
  ) : null;

  async function pick(file: File | undefined) {
    if (!file) return;
    setError(null);
    setProgress(0);
    try {
      onUploaded(await uploadVerificationDocument(tenantId, document.key, file, setProgress));
      closeUpload();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The upload failed. Please try again.");
    } finally {
      setProgress(null);
      if (input.current) input.current.value = "";
    }
  }

  function closeUpload(): void {
    close();
    setSelected(null);
    setError(null);
    setDragging(false);
  }

  function selectFile(files: FileList): void {
    const file = files.item(0);
    if (!file) return;
    setSelected(files.length === 1 ? file : null);
    setError(files.length === 1 ? null : "Choose one file per document.");
  }

  return (
    <li className="grid grid-cols-[2.25rem_minmax(0,1fr)] items-start gap-x-3 gap-y-2 py-4 first:pt-0 last:pb-0 @min-[36rem]:grid-cols-[2.25rem_minmax(0,1fr)_auto]">
      <span className="grid size-9 place-items-center rounded-lg bg-brand-tint text-burnt-dark">
        <Icon name="document" className="size-5" />
      </span>
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h3 className="min-w-0 wrap-anywhere text-sm font-semibold text-ink">{document.title}</h3>
          {status}
        </div>
        <p className="text-xs/5 text-muted">{document.hint}</p>
        {document.fileName && (
          <p className="flex flex-wrap items-baseline gap-x-1.5 text-xs/5 text-muted">
            <span className="min-w-0 wrap-anywhere font-semibold text-body">{document.fileName}</span>
            {date && <span><span aria-hidden="true">· </span>{dateLabel} {date}</span>}
          </p>
        )}
        {document.rejectionReason && (
          <p className="wrap-anywhere text-xs/5 font-semibold text-danger-text">Reason: {document.rejectionReason}</p>
        )}
      </div>

      {(replacing || canManage) && (
        <div className="col-start-2 flex flex-wrap items-center gap-1 @min-[36rem]:col-start-3 @min-[36rem]:self-center">
          {replacing && (
            <Button variant="ghost" size="xs" aria-haspopup="dialog" aria-label={`Preview details for ${document.title}`}
              onClick={(event) => open("preview", event.currentTarget)}>
              Preview
            </Button>
          )}
          {canManage && (
            <Button variant="brand-outline" size="xs" aria-haspopup="dialog" aria-label={`${uploadLabel} ${document.title}`}
              onClick={(event) => open("upload", event.currentTarget)}>
              {uploadLabel}
            </Button>
          )}
          {replacing && canManage && (
            <span title="Submitted documents cannot be deleted from the merchant workspace.">
              <Button variant="ghost" size="xs" disabled aria-label={`Delete ${document.title} (unavailable)`}>Delete</Button>
            </span>
          )}
        </div>
      )}

      {dialog === "upload" && (
        <AccountPreviewDialog
          title={`${uploadLabel} Document`}
          context={document.title}
          onClose={() => { if (!uploading) closeUpload(); }}
          onSubmit={(event) => {
            event.preventDefault();
            if (selected && !uploading) void pick(selected);
          }}
          actions={
            <>
              <Button variant="secondary" disabled={uploading} onClick={closeUpload}>Cancel</Button>
              <Button variant="brand" type="submit" disabled={!selected || uploading}>
                {uploading ? `Uploading ${progress}%` : `${uploadLabel} document`}
              </Button>
            </>
          }
        >
          {document.fileName && <p className="wrap-anywhere text-sm text-muted">This will replace {document.fileName}.</p>}
          <div className="space-y-2">
            <input
              ref={input}
              type="file"
              accept={acceptedFiles}
              hidden
              disabled={uploading}
              onChange={(event) => {
                if (event.currentTarget.files) selectFile(event.currentTarget.files);
                event.currentTarget.value = "";
              }}
            />
            <Button
              variant="ghost"
              size="form"
              aria-disabled={uploading}
              aria-describedby={formatsId}
              className={cn(
                "h-auto! min-h-20 w-full justify-start! gap-3! rounded-lg border border-dashed px-4 py-3 text-left whitespace-normal! hover:border-burnt hover:bg-brand-tint! aria-disabled:opacity-50",
                dragging ? "border-burnt bg-brand-tint!" : "border-outline bg-mist/50!",
              )}
              onClick={() => input.current?.click()}
              onDragOver={(event) => {
                if (!event.dataTransfer.types.includes("Files")) return;
                event.preventDefault();
                event.dataTransfer.dropEffect = uploading ? "none" : "copy";
                setDragging(!uploading);
              }}
              onDragLeave={(event) => {
                if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
                setDragging(false);
              }}
              onDrop={(event) => {
                event.preventDefault();
                setDragging(false);
                if (!uploading) selectFile(event.dataTransfer.files);
              }}
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-burnt/10 text-burnt-dark">
                <Icon name="upload" className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-burnt">
                  {selected ? "Choose another file" : "Choose or drop a file"}
                </span>
                <span id={formatsId} className="mt-0.5 block text-xs/5 font-normal text-muted">PDF, JPG, or PNG up to {maxMb} MB.</span>
              </span>
            </Button>
            {selected && <p role="status" className="wrap-anywhere text-sm text-body">{selected.name}</p>}
          </div>
          {uploading && (
            <div
              role="progressbar"
              aria-label={`Uploading ${document.title}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
              className="h-1.5 w-full overflow-hidden rounded-full bg-mist"
            >
              <div className="h-full bg-burnt transition-[width]" style={{ width: `${progress}%` }} />
            </div>
          )}
          {error && <p role="alert" className="text-sm font-semibold text-danger-text">{error}</p>}
        </AccountPreviewDialog>
      )}

      {dialog === "preview" && (
        <AccountPreviewDialog title="Document Details" context={document.title} onClose={close}
          actions={<Button variant="secondary" onClick={close}>Close</Button>}>
          <dl className="grid gap-4 sm:grid-cols-2">
            <div className="min-w-0">
              <dt className="text-xs text-muted">File name</dt>
              <dd className="mt-1 wrap-anywhere text-sm font-semibold">{document.fileName ?? "Unavailable"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Status</dt>
              <dd className="mt-1">{status}</dd>
            </div>
            {date && (
              <div>
                <dt className="text-xs text-muted">{dateLabel}</dt>
                <dd className="mt-1 text-sm font-semibold">{date}</dd>
              </div>
            )}
          </dl>
          <p className="rounded-lg bg-mist p-3 text-sm text-muted">File preview and deletion are unavailable in the merchant workspace.</p>
        </AccountPreviewDialog>
      )}
    </li>
  );
}
