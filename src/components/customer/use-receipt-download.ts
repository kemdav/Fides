"use client";

import { useState } from "react";
import { receiptPdfName } from "@/features/customer-receipts/model";
import { useTenant } from "@/providers/tenant-provider";

/** the receipt PDF from the server. throws when it cannot be prepared */
export async function fetchReceiptPdf(slug: string, paymentId: string, inline = false): Promise<Blob> {
  const response = await fetch(`/${slug}/customer/receipts/${encodeURIComponent(paymentId)}/pdf${inline ? "?inline=1" : ""}`);
  if (!response.ok || response.headers.get("content-type") !== "application/pdf") throw new Error("unavailable");
  return response.blob();
}

export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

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
      saveBlob(await fetchReceiptPdf(slug, paymentId), receiptPdfName(number));
    } catch {
      setError("We couldn't prepare this receipt. Please try again.");
    } finally {
      setPendingId(null);
    }
  }

  return { pendingId, error, download, clearError: () => setError(null) };
}
