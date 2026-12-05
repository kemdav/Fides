"use client";

import { useId, useRef, useState, type JSX } from "react";
import { Icon } from "@/components/admin/icon";
import type { PillTone } from "@/components/admin/primitives";
import { AccountPreviewDialog, useAccountPreviewDialog } from "@/components/merchant/account/account-preview-dialog";
import { Button } from "@/components/ui";
import { STATUS_LABELS, VERIFICATION_FILE_LIMITS, type DocumentStatus, type DocumentView } from "@/features/business-verification/model";
import { cn } from "@/lib/utils";
import { uploadVerificationDocument } from "./upload-verification-document";
import { VerificationDocumentDetails, VerificationDocumentItem, type VerificationDocumentDisplay } from "./verification-document-display";

const TONES: Record<DocumentStatus, PillTone> = {
  not_submitted: "neutral",
  pending: "warning",
  approved: "success",
  rejected: "danger",
};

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
  const { dialog, open, close } = useAccountPreviewDialog<"upload" | "details">();
  const [selected, setSelected] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const uploading = progress !== null;
  const replacing = document.status !== "not_submitted";
  const uploadLabel = replacing ? "Replace" : "Upload";
  const display: VerificationDocumentDisplay = {
    title: document.title,
    hint: document.hint,
    status: {
      label: document.status === "approved" ? "Verified" : STATUS_LABELS[document.status],
      tone: TONES[document.status],
    },
    fileName: document.fileName,
    date: document.updatedAt ? { label: document.status === "pending" ? "Uploaded" : "Updated", value: document.updatedAt } : null,
    rejectionReason: document.rejectionReason,
  };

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
    <VerificationDocumentItem document={display}
      actions={(replacing || canManage) && (
        <>
          {replacing && (
            <Button variant="ghost" size="xs" aria-haspopup="dialog" aria-label={`Details for ${document.title}`}
              onClick={(event) => open("details", event.currentTarget)}>
              Details
            </Button>
          )}
          {canManage && (
            <Button variant="brand-outline" size="xs" aria-haspopup="dialog" aria-label={`${uploadLabel} ${document.title}`}
              onClick={(event) => open("upload", event.currentTarget)}>
              {uploadLabel}
            </Button>
          )}
        </>
      )}>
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

      {dialog === "details" && (
        <VerificationDocumentDetails document={display} onClose={close}
          note="File preview and deletion are unavailable in the merchant workspace." />
      )}
    </VerificationDocumentItem>
  );
}
