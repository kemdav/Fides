"use client";

import { useId, useState, useTransition, type FormEvent, type JSX } from "react";
import Image from "next/image";
import { AuthPasswordField } from "@/components/auth/auth-ui";
import { CustomerVerificationCode } from "@/components/customer/auth/customer-verification-code";
import { Button } from "@/components/ui/button";
import { MascotLoadingDialog } from "@/components/ui/mascot-loading-dialog";
import { SuccessFeedbackModal } from "@/components/merchant/services/confirmation-modals";
import { confirmAuthenticatorSchema } from "@/features/merchant-account/schema";
import type { ActionResult } from "@/lib/result";
import type { AuthenticatorSetup } from "@/features/merchant-account/service";
import { REGISTRATION_CODE_LENGTH } from "@/lib/registration/options";
import { AccountPreviewDialog } from "./account-preview-dialog";

type CodesResult = ActionResult<{ recoveryCodes: string[] } | null>;

/** the codes are shown once, so they can be copied or saved as a file before the dialog is closed */
export function RecoveryCodesDialog({ codes, onClose }: { codes: string[]; onClose: () => void }): JSX.Element {
  const [copied, setCopied] = useState(false);
  const text = codes.join("\n");

  function copy(): void {
    void navigator.clipboard.writeText(text).then(() => setCopied(true), () => setCopied(false));
  }

  function download(): void {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([`Fides recovery codes\n\n${text}\n`], { type: "text/plain" }));
    link.download = "fides-recovery-codes.txt";
    link.click();
    URL.revokeObjectURL(link.href);
  }

  return (
    <AccountPreviewDialog title="Save Your Recovery Codes" onClose={onClose}
      description="Each code signs you in once if you lose your authenticator app. They are shown only now, so keep them somewhere safe."
      actions={
        <>
          <Button variant="secondary" onClick={copy}>{copied ? "Copied" : "Copy codes"}</Button>
          <Button variant="secondary" onClick={download}>Download</Button>
          <Button variant="brand" onClick={onClose}>I&apos;ve saved them</Button>
        </>
      }>
      <ul aria-label="Recovery codes" className="grid grid-cols-2 gap-2 rounded-lg bg-mist p-3 text-center font-mono text-sm font-semibold tabular-nums select-all">
        {codes.map((code) => <li key={code}>{code}</li>)}
      </ul>
    </AccountPreviewDialog>
  );
}

export function RenewRecoveryCodesDialog({ onRenew, onClose }: {
  onRenew: (currentPassword: string) => Promise<ActionResult<{ recoveryCodes: string[] }>>;
  onClose: () => void;
}): JSX.Element {
  const id = useId();
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [error, setError] = useState("");
  const [codes, setCodes] = useState<string[] | null>(null);
  const [pending, startTransition] = useTransition();

  if (codes) return <RecoveryCodesDialog codes={codes} onClose={onClose} />;

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (pending) return;
    setError("");
    if (!password) {
      setPasswordError("Enter your current password.");
      return;
    }
    startTransition(async () => {
      try {
        const result = await onRenew(password);
        if (result.ok) setCodes(result.value.recoveryCodes);
        else if (result.fieldErrors?.currentPassword) setPasswordError(result.fieldErrors.currentPassword);
        else setError(result.error);
      } catch {
        setError("Could not make new recovery codes. Try again.");
      }
    });
  }

  return (
    <AccountPreviewDialog title="Get New Recovery Codes" onClose={() => { if (!pending) onClose(); }} onSubmit={submit}
      description="New codes replace the ones you have now, which stop working. Enter your current password to continue."
      actions={
        <>
          <Button variant="secondary" disabled={pending} onClick={onClose}>Cancel</Button>
          <Button variant="brand" type="submit" disabled={pending} formNoValidate>Get new codes</Button>
        </>
      }>
      {pending && <MascotLoadingDialog label="Making your recovery codes…" />}
      {error && <p role="alert" className="text-sm text-danger-dark">{error}</p>}
      <AuthPasswordField id={`${id}-password`} name="currentPassword" label="Current password" autoComplete="current-password"
        maxLength={1024} value={password} required disabled={pending} error={passwordError}
        onChange={(event) => {
          setPassword(event.currentTarget.value);
          setPasswordError("");
        }} />
    </AccountPreviewDialog>
  );
}

function StepIntro({ title, children }: { title: string; children: string }): JSX.Element {
  return (
    <div className="space-y-1 text-center">
      <h3 className="text-lg font-semibold">{title}</h3>
      <p className="mx-auto max-w-sm text-sm text-muted">{children}</p>
    </div>
  );
}

export function AuthenticatorSetupDialog({ setup, onConfirm, onClose }: {
  setup: AuthenticatorSetup;
  onConfirm: (input: { factorId: string; code: string }) => Promise<CodesResult>;
  onClose: () => void;
}): JSX.Element {
  const [step, setStep] = useState<"scan" | "code">("scan");
  const [digits, setDigits] = useState<string[]>(() => Array.from({ length: REGISTRATION_CODE_LENGTH }, () => ""));
  const [attempt, setAttempt] = useState(0);
  const [codeError, setCodeError] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();

  // a wrong code clears the tiles and remounts them so typing can start again at the first one
  function reject(message: string): void {
    setCodeError(message);
    setDigits(Array.from({ length: REGISTRATION_CODE_LENGTH }, () => ""));
    setAttempt((current) => current + 1);
  }

  function verify(code: string): void {
    if (pending) return;
    const parsed = confirmAuthenticatorSchema.safeParse({ factorId: setup.factorId, code });
    setError("");
    if (!parsed.success) {
      reject(parsed.error.issues[0]?.message ?? "Enter the 6 digits shown in your app.");
      return;
    }
    startTransition(async () => {
      try {
        const result = await onConfirm(parsed.data);
        if (result.ok) {
          setRecoveryCodes(result.value?.recoveryCodes ?? []);
          setDone(true);
        } else if (result.fieldErrors?.code) reject(result.fieldErrors.code);
        else {
          setError(result.error);
          reject("");
        }
      } catch {
        setError("Could not check the code. Try again.");
        reject("");
      }
    });
  }

  if (done && recoveryCodes.length > 0) return <RecoveryCodesDialog codes={recoveryCodes} onClose={onClose} />;
  if (done) {
    return (
      <SuccessFeedbackModal isOpen onClose={onClose} title="Authenticator App Enabled"
        description="Your authenticator app is now linked to this account." />
    );
  }

  const scanning = step === "scan";
  return (
    <AccountPreviewDialog title="Set Up Authenticator App" onClose={() => { if (!pending) onClose(); }}
      actions={scanning ? (
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant="brand" onClick={() => setStep("code")}>Next</Button>
        </>
      ) : (
        <>
          <Button variant="secondary" disabled={pending} onClick={() => { setError(""); setCodeError(""); setStep("scan"); }}>Back</Button>
          <Button variant="brand" disabled={pending || digits.join("").length !== REGISTRATION_CODE_LENGTH}
            onClick={() => verify(digits.join(""))}>Confirm</Button>
        </>
      )}>
      {pending && <MascotLoadingDialog label="Verifying your code…" />}
      {error && <p role="alert" className="text-sm text-danger-dark">{error}</p>}
      {scanning ? (
        <div className="flex flex-col items-center gap-5 py-2">
          <StepIntro title="Scan the QR code">
            Use Google Authenticator, Authy, or 1Password. You can also enter the key by hand.
          </StepIntro>
          <Image src={setup.qrCode} alt="QR code for your authenticator app" width={160} height={160} unoptimized
            className="size-40 shrink-0 rounded-lg border border-hairline bg-white p-2" />
          <div className="w-full max-w-sm rounded-lg bg-mist px-3 py-2.5 text-center">
            <p className="text-xs text-muted">Can&apos;t scan? Enter this key instead</p>
            <p className="mt-1 text-sm font-semibold tabular-nums break-words select-all">{setup.secret.match(/.{1,4}/g)?.join(" ") ?? setup.secret}</p>
          </div>
          <a href={setup.uri} className="text-sm font-semibold text-burnt hover:text-burnt-dark hover:underline focus-visible:ring-2 focus-visible:ring-burnt/40 focus-visible:outline-none md:hidden">
            Open in your authenticator app
          </a>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-5 py-2">
          <StepIntro title="Enter the 6-digit code">
            Open your authenticator app and type the code shown for Fides. A new code appears every 30 seconds.
          </StepIntro>
          <div className="w-full max-w-sm">
            <CustomerVerificationCode key={attempt} label="6-digit code from your app" hideLabel digits={digits} error={codeError} disabled={pending}
              onChange={(next) => {
                setDigits(next);
                setCodeError("");
                if (next.join("").length === REGISTRATION_CODE_LENGTH) verify(next.join(""));
              }} />
          </div>
        </div>
      )}
    </AccountPreviewDialog>
  );
}

export function DisableAuthenticatorDialog({ onDisable, onClose, onDisabled }: {
  onDisable: (currentPassword: string) => Promise<ActionResult<null>>;
  onClose: () => void;
  onDisabled: () => void;
}): JSX.Element {
  const id = useId();
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (pending) return;
    setError("");
    if (!password) {
      setPasswordError("Enter your current password.");
      return;
    }
    startTransition(async () => {
      try {
        const result = await onDisable(password);
        if (result.ok) onDisabled();
        else if (result.fieldErrors?.currentPassword) setPasswordError(result.fieldErrors.currentPassword);
        else setError(result.error);
      } catch {
        setError("Could not turn off the authenticator app. Try again.");
      }
    });
  }

  return (
    <AccountPreviewDialog title="Turn Off Authenticator App?" onClose={() => { if (!pending) onClose(); }} onSubmit={submit}
      description="Your account will rely on your password alone. Enter your current password to confirm."
      actions={
        <>
          <Button variant="secondary" disabled={pending} onClick={onClose}>Cancel</Button>
          <Button variant="danger" type="submit" disabled={pending} formNoValidate>Turn off</Button>
        </>
      }>
      {pending && <MascotLoadingDialog label="Turning off your authenticator app…" />}
      {error && <p role="alert" className="text-sm text-danger-dark">{error}</p>}
      <AuthPasswordField id={`${id}-password`} name="currentPassword" label="Current password" autoComplete="current-password"
        maxLength={1024} value={password} required disabled={pending} error={passwordError}
        onChange={(event) => {
          setPassword(event.currentTarget.value);
          setPasswordError("");
        }} />
    </AccountPreviewDialog>
  );
}
