"use client";

import type { JSX } from "react";
import { Surface, type PillTone } from "@/components/admin/primitives";
import { primaryDocumentFiles, primaryDocumentTypes } from "@/components/merchant/account/account-document-samples";
import { useAccountPreviewDialog } from "@/components/merchant/account/account-preview-dialog";
import { Button } from "@/components/ui";
import { VerificationDocumentDetails, VerificationDocumentItem, type VerificationDocumentDisplay } from "./verification-document-display";

const sampleTones = {
  Verified: "success",
  "Pending review": "warning",
  "On file": "neutral",
} satisfies Record<(typeof primaryDocumentFiles)[keyof typeof primaryDocumentFiles]["status"], PillTone>;

export function PrimaryVerificationDocuments({ showSamples }: { showSamples: boolean }): JSX.Element {
  const { dialog, open, close } = useAccountPreviewDialog<VerificationDocumentDisplay>();

  return (
    <Surface className="flex min-w-0 flex-col gap-4 rounded-xl border border-hairline">
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-2xl text-ink">Primary Verification Documents</h2>
        <p className="text-sm text-muted">
          {showSamples ? "Sample onboarding records for Bella Vita Studio." : "Onboarding document records are unavailable in the merchant workspace."}
        </p>
      </div>
      <ul className="@container flex min-w-0 flex-col divide-y divide-hairline">
        {primaryDocumentTypes.map(({ id, title, category }) => {
          const file = showSamples ? primaryDocumentFiles[id] : null;
          const document: VerificationDocumentDisplay = {
            title,
            hint: category,
            status: file ? { label: file.status, tone: sampleTones[file.status] } : { label: "Unavailable", tone: "neutral" },
            fileName: file?.name,
            date: file ? { label: "Uploaded", value: file.uploadedAt } : null,
          };

          return (
            <VerificationDocumentItem key={id} document={document} actions={file && (
              <Button variant="ghost" size="xs" aria-haspopup="dialog" aria-label={`Details for ${title}`}
                onClick={(event) => open(document, event.currentTarget)}>
                Details
              </Button>
            )} />
          );
        })}
      </ul>
      {dialog && (
        <VerificationDocumentDetails document={dialog} onClose={close}
          note="This is a sample onboarding record. File preview and deletion are unavailable in the merchant workspace." />
      )}
    </Surface>
  );
}
