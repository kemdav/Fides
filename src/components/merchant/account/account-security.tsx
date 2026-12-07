"use client";

import { useId, useRef, useState, type JSX } from "react";
import { Icon } from "@/components/admin/icon";
import { WarningDialogIcon } from "@/components/ui/warning-dialog-icon";
import { StatusPill, Surface } from "@/components/admin/primitives";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/input";
import { MANILA_TIMEZONE } from "@/lib/date-utils";
import { AccountPreviewDialog, useAccountPreviewDialog } from "./account-preview-dialog";
import { ChangePasswordDialog } from "./change-password-dialog";

const demoCode = "123456";
const demoSetupKey = "JBSWY3DPEHPK3PXP";

type SecurityDialog = "password" | "setup" | "codes" | "regenerate" | "disable";

const passwordDate = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: MANILA_TIMEZONE });

function generateCodes(): string[] {
  const codes = new Set<string>();
  while (codes.size < 8) {
    const bytes = crypto.getRandomValues(new Uint8Array(4));
    const code = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
    codes.add(`${code.slice(0, 4)}-${code.slice(4)}`);
  }
  return [...codes];
}

async function copyText(text: string, message: string): Promise<string> {
  try {
    await navigator.clipboard.writeText(text);
    return message;
  } catch {
    return "Clipboard unavailable. Select the text to copy it manually.";
  }
}

function downloadCodes(codes: readonly string[]): void {
  const file = new Blob([codes.join("\n"), "\n"], { type: "text/plain" });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = "fides-sample-recovery-codes.txt";
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function AccountSecurity({ onNotify }: { onNotify: (message: string) => void }): JSX.Element {
  const [passwordUpdatedAt, setPasswordUpdatedAt] = useState("2026-11-02T04:00:00Z");
  const [codes, setCodes] = useState<string[] | null>(null);
  const setupButton = useRef<HTMLButtonElement>(null);
  const { dialog, open, close } = useAccountPreviewDialog<SecurityDialog>(setupButton);
  const enabled = codes !== null;

  function confirmPasswordChange(): void {
    setPasswordUpdatedAt(new Date().toISOString());
    close();
    onNotify("Password change preview complete");
  }

  function saveAuthenticator(): void {
    if (!enabled) setCodes(generateCodes());
    close();
    onNotify(enabled ? "Authenticator updated" : "Two-factor authentication enabled");
  }

  function disable(): void {
    setCodes(null);
    close();
    onNotify("Two-factor authentication disabled");
  }

  return (
    <Surface className="w-full min-w-0 border border-hairline">
      <h2 className="text-xl font-semibold">Password &amp; Security (2FA)</h2>
      <ul className="mt-5 divide-y divide-hairline border-t border-hairline">
        <li className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div className="min-w-0 flex-1 basis-36">
            <h3 className="text-sm font-semibold">Password</h3>
            <p className="mt-1 text-sm text-muted">Last updated <time dateTime={passwordUpdatedAt}>{passwordDate.format(new Date(passwordUpdatedAt))}</time></p>
          </div>
          <Button variant="brand-outline" size="xs" aria-haspopup="dialog" onClick={(event) => open("password", event.currentTarget)}>
            Change Password
          </Button>
        </li>
        <li className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div className="min-w-0 flex-1 basis-36">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold">Authenticator App</h3>
              <StatusPill tone={enabled ? "success" : "neutral"}>{enabled ? "Enabled" : "Not enabled"}</StatusPill>
            </div>
            <p className="mt-1 text-sm text-muted">Use 6-digit codes from an authenticator app.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button ref={setupButton} variant={enabled ? "brand-outline" : "brand"} size="xs" aria-haspopup="dialog" onClick={(event) => open("setup", event.currentTarget)}>
              {enabled ? "Manage" : "Enable 2FA"}
            </Button>
            {enabled && (
              <Button variant="ghost" size="xs" aria-haspopup="dialog" onClick={(event) => open("disable", event.currentTarget)}>
                Disable
              </Button>
            )}
          </div>
        </li>
        <li className="flex flex-wrap items-center justify-between gap-3 pt-4">
          <div className="min-w-0 flex-1 basis-36">
            <h3 className="text-sm font-semibold">Backup / Recovery Codes</h3>
            <p className="mt-1 text-sm text-muted">{codes ? `${codes.length} sample one-time codes` : "One-time codes are available after setup."}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="brand-outline" size="xs" aria-haspopup="dialog" disabled={!codes} onClick={(event) => open("codes", event.currentTarget)}>View Codes</Button>
            {codes && <Button variant="ghost" size="xs" aria-haspopup="dialog" onClick={(event) => open("regenerate", event.currentTarget)}>Regenerate</Button>}
          </div>
        </li>
      </ul>
      {dialog === "password" && <ChangePasswordDialog onClose={close} onConfirm={confirmPasswordChange} />}
      {dialog === "setup" && <AuthenticatorDialog enabled={enabled} onClose={close} onVerify={saveAuthenticator} />}
      {(dialog === "codes" || dialog === "regenerate") && codes && (
        <RecoveryCodesDialog codes={codes} regenerating={dialog === "regenerate"} onClose={close} onRegenerate={() => {
          setCodes(generateCodes());
          open("codes");
        }} />
      )}
      {dialog === "disable" && (
        <AccountPreviewDialog key="disable" title="Disable Two-Factor Authentication?" onClose={close} actions={
          <>
            <Button variant="secondary" onClick={close}>Cancel</Button>
            <Button variant="danger" onClick={disable}>Disable 2FA</Button>
          </>
        }>
          <WarningDialogIcon className="mx-auto mb-4 size-12" />
          <p className="text-sm text-muted">This clears the authenticator setup and recovery codes for this preview.</p>
        </AccountPreviewDialog>
      )}
    </Surface>
  );
}

function AuthenticatorDialog({ enabled, onClose, onVerify }: {
  enabled: boolean;
  onClose: () => void;
  onVerify: () => void;
}): JSX.Element {
  const codeId = useId();
  const [code, setCode] = useState("");
  const [error, setError] = useState(false);
  const [feedback, setFeedback] = useState("");

  return (
    <AccountPreviewDialog title={enabled ? "Manage Authenticator" : "Set Up Authenticator"} onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault();
        if (code === demoCode) onVerify();
        else setError(true);
      }} actions={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant="brand" type="submit" disabled={code.length !== demoCode.length}>Verify &amp; Save</Button>
        </>
      }>
      <div className="flex flex-col items-center gap-2 rounded-xl border border-hairline bg-mist px-4 py-4">
        <div className="grid size-28 place-items-center rounded-lg border border-hairline bg-white">
          <Icon name="qr-code" className="size-20 text-ink" />
        </div>
        <p className="text-xs text-muted">Example QR code</p>
      </div>
      <div>
        <p className="text-sm font-semibold">Manual setup key</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <code className="wrap-anywhere rounded-md bg-mist px-3 py-2 text-sm font-semibold">{demoSetupKey}</code>
          <Button variant="secondary" size="xs" onClick={() => void copyText(demoSetupKey, "Setup key copied").then(setFeedback)}>Copy key</Button>
        </div>
        <p role="status" className="mt-1 text-xs text-muted">{feedback}</p>
      </div>
      <div>
        <label htmlFor={codeId} className="block text-sm font-semibold">6-digit verification code</label>
        <p id={`${codeId}-hint`} className="mt-1 text-xs text-muted">Use <strong>{demoCode}</strong> to verify this demo.</p>
        <input id={codeId} inputMode="numeric" autoComplete="off" value={code} aria-invalid={error}
          aria-describedby={error ? `${codeId}-hint ${codeId}-error` : `${codeId}-hint`}
          onChange={(event) => {
            setCode(event.target.value.replace(/[^0-9]/g, "").slice(0, demoCode.length));
            setError(false);
          }} className={inputClasses(error) + " mt-2"} />
        {error && <p id={`${codeId}-error`} role="alert" className="mt-1 text-sm text-danger-dark">Enter the demo verification code to continue.</p>}
      </div>
    </AccountPreviewDialog>
  );
}

function RecoveryCodesDialog({ codes, regenerating, onClose, onRegenerate }: {
  codes: readonly string[];
  regenerating: boolean;
  onClose: () => void;
  onRegenerate: () => void;
}): JSX.Element {
  const [feedback, setFeedback] = useState("");

  return (
    <AccountPreviewDialog title={regenerating ? "Regenerate Recovery Codes?" : "Recovery Codes"} onClose={onClose} actions={
      regenerating ? (
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant="brand" onClick={() => {
            onRegenerate();
            setFeedback("Recovery codes regenerated");
          }}>Regenerate</Button>
        </>
      ) : (
        <>
          <Button variant="secondary" onClick={onClose}>Close</Button>
          <Button variant="brand-outline" onClick={() => downloadCodes(codes)}>Download codes</Button>
          <Button variant="brand" onClick={() => void copyText(codes.join("\n"), "Recovery codes copied").then(setFeedback)}>Copy codes</Button>
        </>
      )
    }>
      {regenerating ? <p className="text-sm text-muted">New sample codes will replace your current set.</p> : (
        <>
          <p className="text-sm text-muted">Sample one-time codes for this preview.</p>
          <ul className="grid grid-cols-2 gap-2 rounded-xl bg-mist p-3">
            {codes.map((code) => <li key={code}><code className="block rounded-md bg-white px-2 py-2 text-center text-sm font-semibold">{code}</code></li>)}
          </ul>
          <p role="status" className="text-sm text-muted">{feedback}</p>
        </>
      )}
    </AccountPreviewDialog>
  );
}
