"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { ReactElement } from "react";
import { useRouter } from "next/navigation";
import { verifyCheckInCodeAction } from "@/app/actions/check-in";
import { Icon } from "@/components/admin/icon";
import { StaffConfirmationDialog } from "@/components/merchant/staff/staff-confirmation-dialog";
import { AppointmentDetailsModal } from "@/components/merchant/overview/appointment-details-modal";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { checkInCodeSchema, invalidCheckInCodeMessage } from "@/features/check-in/schema";
import type { CheckInSyncResult } from "@/features/check-in/schema";
import { useOfflineCheckIn } from "@/lib/pwa/use-offline-check-in";
import { QrCamera } from "./qr-camera";

type Step = "code" | "confirm" | "queued" | "done";

export function QrCheckInButton({
  tenantId,
}: {
  tenantId: string;
}): ReactElement {
  const [open, setOpen] = useState(false);
  const [cameraMode, setCameraMode] = useState<"scanning" | "manual">(
    "scanning",
  );
  const [code, setCode] = useState("");
  const [scanned, setScanned] = useState(false);
  const [error, setError] = useState("");
  const [dismissedSyncError, setDismissedSyncError] = useState("");
  const [pending, setPending] = useState(false);
  const [step, setStep] = useState<Step>("code");
  const [appointmentId, setAppointmentId] = useState<string | null>(null);
  const titleId = useId();
  const codeId = useId();
  const hintId = useId();
  const codeInput = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const onSynced = useCallback((results: CheckInSyncResult[]) => {
    if (results.some((result) => result.success)) router.refresh();
  }, [router]);
  const { online, queueCheckIn, pending: queuedCount, outcomes, syncError, isSyncing, retrySync, dismissOutcomes } =
    useOfflineCheckIn(onSynced, tenantId);
  const synced = outcomes.filter((entry) => entry.result?.success).length;
  const rejected = outcomes.length - synced;
  const rejectionReasons = [...new Set(outcomes.flatMap(({ result }) => result && !result.success ? [result.error] : []))];
  const showSyncReport = outcomes.length > 0 || (online && queuedCount > 0 && Boolean(syncError) && syncError !== dismissedSyncError);
  const needsAttention = rejected > 0 || queuedCount > 0;

  function closeSyncReport() {
    const outcome = outcomes.find((entry) => entry.appointmentId === appointmentId)?.result;
    if (open && step === "queued" && outcome) {
      if (outcome.success) setOpen(false);
      else goBack();
    }
    dismissOutcomes();
    setDismissedSyncError(syncError);
  }

  useEffect(() => {
    if (!open) return;
    if (step === "code" && !error && (cameraMode === "manual" || codeInput.current?.value)) {
      codeInput.current?.focus();
    }
  }, [open, cameraMode, step, error]);

  const handleScan = useCallback((raw: string) => {
    if (codeInput.current?.value.trim()) return;

    const parsed = checkInCodeSchema.safeParse(raw);
    if (parsed.success) {
      setCameraMode("manual");
      setCode(parsed.data);
      setScanned(true);
      setError("");
    } else {
      setError(
        "This QR code does not contain an appointment check-in code.",
      );
    }
  }, []);

  function reset() {
    setCameraMode("scanning");
    setCode("");
    setScanned(false);
    setError("");
    setStep("code");
    setAppointmentId(null);
  }

  // step 1: verify code and fetch appointment details (online)
  // or queue directly (offline)
  async function verifyCode() {
    const parsed = checkInCodeSchema.safeParse(code);
    if (!parsed.success) {
      setError(invalidCheckInCodeMessage);
      return;
    }

    // ── offline path: queue for later ──────────────────────────────────────
    if (!online) {
      setPending(true);
      try {
        await queueCheckIn(tenantId, parsed.data);
        setDismissedSyncError("");
        setAppointmentId(parsed.data);
        setStep("queued");
      } catch {
        setError("Could not save the check-in. Please try again.");
      } finally {
        setPending(false);
      }
      return;
    }

    // ── online path: verify via server action ─────────────────────────────
    setPending(true);
    setError("");
    try {
      const result = await verifyCheckInCodeAction({
        tenantId,
        code: parsed.data,
      });
      if (result.success && result.data) {
        setAppointmentId(result.data.id);
        setStep("confirm");
      } else {
        setError(
          !result.success
            ? result.error
            : "Could not load the appointment. Try again.",
        );
      }
    } catch {
      setError("Could not verify the check-in code. Try again.");
    } finally {
      setPending(false);
    }
  }

  function goBack() {
    setStep("code");
    setAppointmentId(null);
    setError("");
  }

  return (
    <>
      <Button
        variant="brand-outline"
        size="form"
        aria-haspopup="dialog"
        onClick={() => {
          reset();
          setOpen(true);
        }}
      >
        <Icon name="qr-code" className="size-5" />
        QR check in
        {queuedCount > 0 && (
          <span className="ml-1 inline-flex size-5 items-center justify-center rounded-full bg-warn-bg text-xs font-bold text-body">
            {queuedCount}
          </span>
        )}
      </Button>
      {open && step === "confirm" && appointmentId ? (
        <AppointmentDetailsModal
          tenantId={tenantId}
          appointmentId={appointmentId}
          onClose={() => setOpen(false)}
          onUpdated={() => router.refresh()}
          checkInFlow={{
            onBack: goBack,
            onCheckedIn: () => setStep("done"),
          }}
        />
      ) : open && error ? (
        <StaffConfirmationDialog
          tone="warning"
          onClose={() => setError("")}
          title="Couldn’t check in"
          description={error}
        >
          <Button variant="brand" size="xs" onClick={() => setError("")}>Got it</Button>
        </StaffConfirmationDialog>
      ) : open && (
        <Modal
          open
          onClose={() => {
            if (!pending) setOpen(false);
          }}
          labelledBy={titleId}
          className="max-h-[calc(100dvh-2rem)] overflow-y-auto"
        >
          <header className="mb-4 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h2
                id={titleId}
                className="font-display text-[26px] leading-[34px] text-ink"
              >
                QR check in
              </h2>
              {step === "code" && (
                <p className="mt-1 text-xs text-muted">
                  {online
                    ? "Scan the QR code or type the check-in code."
                    : "You are offline. Check-ins will sync when your connection returns."}
                </p>
              )}
            </div>
            <Button
              variant="ghost"
              size="md"
              className="shrink-0"
              disabled={pending}
              onClick={() => setOpen(false)}
              aria-label="Close QR check-in"
            >
              <Icon name="close" className="size-5" />
            </Button>
          </header>

          {/* ── offline banner ──────────────────────────────────────────── */}
          {!online && step === "code" && (
            <div className="mb-4 flex items-start gap-3 rounded-lg bg-warn-bg/60 p-3">
              <Icon name="alert" className="mt-0.5 size-4 shrink-0 text-body" />
              <p className="text-sm text-body">
                You are offline. The check-in will be saved locally and synced automatically
                once your connection is restored.
              </p>
            </div>
          )}

          {/* ── Step 1: Code entry ───────────────────────────────────── */}
          {step === "code" && (
            <form
              className="space-y-4"
              aria-busy={pending}
              onSubmit={(event) => {
                event.preventDefault();
                if (!pending) void verifyCode();
              }}
            >
              {cameraMode === "scanning" && online && <QrCamera onScan={handleScan} />}
              {scanned && (
                <p
                  role="status"
                  className="rounded-lg bg-success/10 p-3 text-sm text-ink"
                >
                  QR code scanned. Click {online ? "Verify code" : "Queue check in"} to continue.
                </p>
              )}
              {cameraMode === "scanning" && online && (
                <div className="flex items-center gap-3">
                  <span className="h-px flex-1 bg-hairline" />
                  <span className="text-xs font-semibold uppercase tracking-wide text-muted">
                    or enter manually
                  </span>
                  <span className="h-px flex-1 bg-hairline" />
                </div>
              )}
              <div className="space-y-2">
                <label
                  htmlFor={codeId}
                  className="block text-sm font-semibold"
                >
                  Appointment check-in code
                </label>
                <input
                  ref={codeInput}
                  id={codeId}
                  className={inputClasses()}
                  aria-describedby={hintId}
                  value={code}
                  onChange={(event) => {
                    setCode(event.target.value);
                    setScanned(false);
                    setError("");
                  }}
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  disabled={pending}
                />
                <p id={hintId} className="text-sm text-muted">
                  You can find the full code in Appointment details.
                </p>
              </div>
              <div className="flex justify-end">
                <Button
                  type="submit"
                  variant="brand"
                  size="form"
                  disabled={pending || !code.trim()}
                >
                  {online ? "Verify code" : "Queue check in"}
                </Button>
              </div>
            </form>
          )}

          {/* ── Queued (offline) confirmation ──────────────────────────── */}
          {step === "queued" && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-lg bg-warn-bg/60 p-3">
                <Icon name="clock" className="mt-0.5 size-4 shrink-0 text-body" />
                <div className="min-w-0 text-sm text-body">
                  <p className="font-semibold">{online ? "Syncing saved check-in" : "Check-in queued"}</p>
                  <p className="mt-1">
                    {online
                      ? "We’ll show the result when the workspace responds."
                      : "Saved on this device. It will sync when your connection returns."}
                  </p>
                </div>
              </div>
              {queuedCount > 0 && (
                <p className="text-xs text-muted">
                  {queuedCount} pending check-in{queuedCount === 1 ? "" : "s"} waiting to sync.
                </p>
              )}
              <Button variant="brand" size="form" onClick={reset}>
                Check in another appointment
              </Button>
            </div>
          )}

          {step === "done" && (
            <div className="space-y-4">
              <p
                role="status"
                className="rounded-lg bg-success/10 p-3 text-sm text-success"
              >
                Appointment checked in successfully.
              </p>
              <Button variant="brand" size="form" onClick={reset}>
                Check in another appointment
              </Button>
            </div>
          )}
        </Modal>
      )}
      {showSyncReport && (
        <StaffConfirmationDialog
          title={needsAttention ? "Check-in sync needs attention" : "Check-ins synced"}
          tone={needsAttention ? "warning" : "success"}
          onClose={closeSyncReport}
          description={<span className="grid gap-2">
            {synced > 0 && <span>{synced === 1 ? "1 appointment was checked in." : `${synced} appointments were checked in.`}</span>}
            {rejected > 0 && <span>{rejected === 1 ? "1 check-in was rejected." : `${rejected} check-ins were rejected.`}</span>}
            {rejectionReasons.map((reason) => <span key={reason}>{reason}</span>)}
            {queuedCount > 0 && <span>
              {queuedCount === 1 ? "1 check-in is" : `${queuedCount} check-ins are`} still saved on this device and waiting to sync.
            </span>}
            {queuedCount > 0 && syncError && <span>{syncError}</span>}
          </span>}
        >
          {online && queuedCount > 0 && (
            <Button variant="secondary" size="xs" onClick={retrySync} disabled={isSyncing}>
              {isSyncing ? "Syncing…" : "Retry sync"}
            </Button>
          )}
          <Button variant="brand" size="xs" onClick={closeSyncReport}>Done</Button>
        </StaffConfirmationDialog>
      )}
    </>
  );
}
