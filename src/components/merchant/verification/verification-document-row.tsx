"use client";

import { useRef, useState } from "react";
import { StatusPill, type PillTone } from "@/components/admin/primitives";
import { Button } from "@/components/ui";
import { STATUS_LABELS, type DocumentStatus, type DocumentView } from "@/features/business-verification/model";
import { uploadVerificationDocument } from "./upload-verification-document";

const TONES: Record<DocumentStatus, PillTone> = {
  not_submitted: "neutral",
  pending: "warning",
  approved: "success",
  rejected: "danger",
};

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString("en-PH", { dateStyle: "medium", timeZone: "Asia/Manila" });
}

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
}) {
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const uploading = progress !== null;
  const replacing = document.status !== "not_submitted";
  const inputId = `file-${document.key}`;

  async function pick(file: File | undefined) {
    if (!file) return;
    setError(null);
    setProgress(0);
    try {
      onUploaded(await uploadVerificationDocument(tenantId, document.key, file, setProgress));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The upload failed. Please try again.");
    } finally {
      setProgress(null);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <li className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold text-ink">{document.title}</p>
            <StatusPill tone={TONES[document.status]}>{STATUS_LABELS[document.status]}</StatusPill>
          </div>
          <p className="text-xs text-subtle">{document.hint}</p>
          {document.fileName ? (
            <p className="break-all text-xs text-muted">
              {document.fileName}
              {document.updatedAt ? ` · ${formatDate(document.updatedAt)}` : ""}
            </p>
          ) : null}
          {document.rejectionReason ? (
            <p className="text-xs font-semibold text-danger-text">Reason: {document.rejectionReason}</p>
          ) : null}
        </div>
        {canManage ? (
          <div>
            <input
              ref={input}
              id={inputId}
              type="file"
              accept="application/pdf,image/jpeg,image/png"
              className="sr-only"
              disabled={uploading}
              onChange={(event) => void pick(event.target.files?.[0])}
            />
            <Button
              variant="brand-outline"
              size="sm"
              disabled={uploading}
              aria-label={`${replacing ? "Replace" : "Upload"} ${document.title}`}
              onClick={() => input.current?.click()}
            >
              {uploading ? `Uploading ${progress}%` : replacing ? "Replace" : "Upload"}
            </Button>
          </div>
        ) : null}
      </div>
      {uploading ? (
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
      ) : null}
      {error ? (
        <p role="alert" className="text-xs font-semibold text-danger-text">
          {error}
        </p>
      ) : null}
    </li>
  );
}
