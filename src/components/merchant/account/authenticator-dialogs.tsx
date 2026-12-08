"use client";

import { useId, useState, useTransition, type FormEvent, type JSX } from "react";
import Image from "next/image";
import { confirmAuthenticatorAction, disableAuthenticatorAction } from "@/app/actions/merchant-account";
import { AuthField, AuthPasswordField } from "@/components/auth/auth-ui";
import { Button } from "@/components/ui/button";
import { SuccessFeedbackModal } from "@/components/merchant/services/confirmation-modals";
import { confirmAuthenticatorSchema } from "@/features/merchant-account/schema";
import type { AuthenticatorSetup } from "@/features/merchant-account/service";
import { AccountPreviewDialog } from "./account-preview-dialog";

export function AuthenticatorSetupDialog({ slug, setup, onClose }: {
  slug: string;
  setup: AuthenticatorSetup;
  onClose: () => void;
}): JSX.Element {
  const id = useId();
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (pending) return;
    const parsed = confirmAuthenticatorSchema.safeParse({ factorId: setup.factorId, code });
    setError("");
    if (!parsed.success) {
      setCodeError(parsed.error.issues[0]?.message ?? "Enter the 6 digits shown in your app.");
      return;
    }
    startTransition(async () => {
      try {
        const result = await confirmAuthenticatorAction(slug, parsed.data);
        if (result.ok) setDone(true);
        else if (result.fieldErrors?.code) setCodeError(result.fieldErrors.code);
        else setError(result.error);
      } catch {
        setError("Could not check the code. Try again.");
      }
    });
  }

  if (done) {
    return (
      <SuccessFeedbackModal isOpen onClose={onClose} title="Authenticator App Enabled"
        description="Your authenticator app is now linked to this account." />
    );
  }

  return (
    <AccountPreviewDialog title="Set Up Authenticator App" onClose={() => { if (!pending) onClose(); }} onSubmit={submit}
      description="Scan the QR code with Google Authenticator, Authy, or 1Password, then enter the 6-digit code it shows."
      actions={
        <>
          <Button variant="secondary" disabled={pending} onClick={onClose}>Cancel</Button>
          <Button variant="brand" type="submit" disabled={pending || code.length !== 6} formNoValidate>
            {pending ? "Checking…" : "Verify and enable"}
          </Button>
        </>
      }>
      {error && <p role="alert" className="text-sm text-danger-dark">{error}</p>}
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
        <Image src={setup.qrCode} alt="QR code for your authenticator app" width={160} height={160} unoptimized
          className="size-40 shrink-0 rounded-lg border border-hairline bg-white p-2" />
        <div className="min-w-0">
          <p className="text-xs text-muted">Can&apos;t scan? Enter this key instead</p>
          <p className="mt-1 font-mono text-sm font-semibold break-all select-all">{setup.secret}</p>
          <a href={setup.uri} className="mt-2 inline-block text-sm font-semibold text-burnt hover:text-burnt-dark hover:underline focus-visible:ring-2 focus-visible:ring-burnt/40 focus-visible:outline-none md:hidden">
            Open in your authenticator app
          </a>
        </div>
      </div>
      <AuthField id={`${id}-code`} name="code" label="6-digit code" inputMode="numeric" pattern="[0-9]*"
        autoComplete="one-time-code" maxLength={6} placeholder="123456" value={code} required disabled={pending}
        error={codeError} className="font-mono tracking-widest"
        onChange={(event) => {
          setCode(event.currentTarget.value.replace(/\D/g, "").slice(0, 6));
          setCodeError("");
        }} />
    </AccountPreviewDialog>
  );
}

export function DisableAuthenticatorDialog({ slug, onClose, onDisabled }: {
  slug: string;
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
        const result = await disableAuthenticatorAction(slug, { currentPassword: password });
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
          <Button variant="danger" type="submit" disabled={pending} formNoValidate>{pending ? "Turning off…" : "Turn off"}</Button>
        </>
      }>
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
