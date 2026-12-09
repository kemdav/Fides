"use client";

import { useState } from "react";
import { receiptPdfName } from "@/features/customer-receipts/model";
import { useTenant } from "@/providers/tenant-provider";

export type ReceiptDownload = {
  /** payment id being prepared, or null */
  pendingId: string | null;
  error: string | null;
  download: (paymentId: string, number: string) => Promise<void>;
  clearError: () => void;
};

/** fetches the receipt PDF from the server and saves it, one at a time */
export function useReceiptDownload(): ReceiptDownload {
  const { slug } = useTenant();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function download(paymentId: string, number: string): Promise<void> {
    if (pendingId) return;
    setPendingId(paymentId);
    setError(null);
    try {
      const response = await fetch(`/${slug}/customer/receipts/${encodeURIComponent(paymentId)}/pdf`);
      if (!response.ok || response.headers.get("content-type") !== "application/pdf") throw new Error("unavailable");
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = receiptPdfName(number);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError("We couldn't prepare this receipt. Please try again.");
    } finally {
      setPendingId(null);
    }
  }

  return { pendingId, error, download, clearError: () => setError(null) };
}
