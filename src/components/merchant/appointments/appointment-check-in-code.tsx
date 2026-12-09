"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";
import { Icon } from "@/components/admin/icon";
import { Button } from "@/components/ui/button";
import { formatQrPassExpiry } from "@/features/qr-passes/model";

export function AppointmentCheckInCode({
  code,
  expiresAt,
  timeZone,
  oneTime = false,
  downloadName = "fides-check-in-qr.png",
}: {
  code: string;
  expiresAt?: string | null;
  timeZone?: string;
  oneTime?: boolean;
  downloadName?: string;
}): ReactElement {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [qrReady, setQrReady] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let active = true;
    void import("qrcode")
      .then(async ({ toCanvas }) => {
        if (!active) return;
        await toCanvas(canvas, code, { width: 168, margin: 2 });
        if (active) {
          canvas.hidden = false;
          setQrReady(true);
        }
      })
      .catch(() => {
        if (active) {
          canvas.hidden = true;
          setQrReady(false);
        }
      });
    return () => {
      active = false;
    };
  }, [code]);

  function copyCode(): void {
    void navigator.clipboard
      .writeText(code)
      .then(() => setCopyStatus("Code copied"))
      .catch(() => setCopyStatus("Could not copy automatically."));
  }

  function downloadQr(): void {
    const canvas = canvasRef.current;
    if (!canvas || !qrReady) return;
    const link = document.createElement("a");
    link.download = downloadName;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  const expiryLabel = expiresAt ? formatQrPassExpiry(expiresAt, timeZone) : "";

  return (
    <div className="space-y-3 rounded-xl border border-hairline bg-mist p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-ink">
          {oneTime ? "One-time check-in QR code" : "Check-in code"}
        </p>
        {oneTime && (
          <span className="rounded-full bg-brand-tint px-2.5 py-0.5 text-xs font-semibold text-burnt">
            Single-use pass
          </span>
        )}
      </div>
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
        <canvas
          ref={canvasRef}
          hidden
          role="img"
          aria-label="One-time appointment check-in QR code"
          className="rounded-lg border border-hairline bg-white p-1"
        />
        <div className="min-w-0 flex-1 space-y-2">
          <p className="break-all font-mono text-xs text-ink sm:text-sm">{code}</p>
          {expiryLabel && (
            <p className="text-xs text-muted">Valid until {expiryLabel}</p>
          )}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button type="button" size="xs" variant="secondary" onClick={copyCode}>
              <Icon name="copy" className="size-3.5" />
              Copy code
            </Button>
            {qrReady && (
              <Button type="button" size="xs" variant="secondary" onClick={downloadQr}>
                <Icon name="qr-code" className="size-3.5" />
                Download QR
              </Button>
            )}
          </div>
          {copyStatus && (
            <p role="status" className="text-xs font-medium text-muted">
              {copyStatus}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
