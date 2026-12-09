"use client";

import { useEffect, useId, useState } from "react";
import type { JSX } from "react";
import { Button } from "@/components/ui/button";
import { DashboardModal, DashboardModalBody, DashboardModalFooter, DashboardModalHeader } from "@/components/ui/dashboard-modal";
import type { CustomerReceipt } from "@/features/customer-receipts/model";
import { useTenant } from "@/providers/tenant-provider";
import { fetchReceiptPdf } from "./use-receipt-download";

type Loaded = { id: string; url: string } | { id: string; failed: true };

/** shows the real PDF the server makes, so what the customer sees is what they save */
export function CustomerReceiptPreview({ receipt, downloading, onClose, onDownload }: {
  receipt: CustomerReceipt | null;
  downloading: boolean;
  onClose: () => void;
  onDownload: () => void;
}): JSX.Element {
  const titleId = useId();
  const { slug } = useTenant();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const receiptId = receipt?.id;

  useEffect(() => {
    if (!receiptId) return;
    let url: string | null = null;
    let cancelled = false;
    fetchReceiptPdf(slug, receiptId, true).then(
      (blob) => {
        url = URL.createObjectURL(blob);
        if (cancelled) URL.revokeObjectURL(url);
        else setLoaded({ id: receiptId, url });
      },
      () => { if (!cancelled) setLoaded({ id: receiptId, failed: true }); },
    );
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [slug, receiptId]);

  const current = loaded && loaded.id === receiptId ? loaded : null;
  const url = current && "url" in current ? current.url : null;
  const failed = current !== null && "failed" in current;

  return (
    <DashboardModal open={receipt !== null} onClose={onClose} labelledBy={titleId} closeOnBackdrop className="sm:max-w-3xl">
      <DashboardModalHeader titleId={titleId} title="Receipt Preview" description={receipt?.number} onClose={onClose} />
      {receipt && (
        <>
          <DashboardModalBody>
            {url ? (
              <iframe title={`Receipt ${receipt.number}`} src={`${url}#view=FitH&toolbar=0`} className="h-[65dvh] w-full rounded-lg border border-hairline bg-mist" />
            ) : failed ? (
              <p role="alert" className="rounded-xl bg-danger-bg p-3 text-sm text-danger-dark">We couldn&apos;t load the preview. You can still download the receipt.</p>
            ) : (
              <p role="status" className="py-16 text-center text-sm text-muted">Preparing your receipt...</p>
            )}
            {url && <p className="text-xs text-muted">If the preview does not show on your phone, use Download as PDF.</p>}
          </DashboardModalBody>
          <DashboardModalFooter className="max-sm:[&>*]:flex-1">
            <Button variant="outline" size="dialog" onClick={onClose}>Close</Button>
            <Button variant="brand" size="dialog" disabled={downloading} onClick={onDownload}>
              {downloading ? "Preparing PDF..." : "Download as PDF"}
            </Button>
          </DashboardModalFooter>
        </>
      )}
    </DashboardModal>
  );
}
