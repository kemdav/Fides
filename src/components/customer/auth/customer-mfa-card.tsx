"use client";

import { useState, type FormEvent, type ReactElement } from "react";
import { AuthBanner, AuthCard, AuthField, AuthSubmit } from "@/components/auth/auth-ui";
import { REGISTRATION_CODE_LENGTH } from "@/lib/registration/options";
import { CustomerVerificationCode } from "./customer-verification-code";

const emptyCode = (): string[] => Array.from({ length: REGISTRATION_CODE_LENGTH }, () => "");

/** the second sign-in step for an account with an authenticator app */
export function CustomerMfaCard({ email, error, pending, onSubmit, onBack }: {
  email: string;
  /** why the last code was refused */
  error?: string;
  pending: boolean;
  onSubmit: (code: string) => void;
  onBack: () => void;
}): ReactElement {
  const [digits, setDigits] = useState(emptyCode);
  // a refused code clears the tiles and remounts them so typing starts at the first one again
  const [attempt, setAttempt] = useState(0);
  // an account that lost its app can sign in once with a recovery code
  const [useRecovery, setUseRecovery] = useState(false);
  const [recovery, setRecovery] = useState("");

  function submitRecovery(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const code = recovery.trim();
    if (pending || !code) return;
    onSubmit(code);
    setRecovery("");
  }

  function submit(code: string): void {
    if (pending || code.length !== REGISTRATION_CODE_LENGTH) return;
    onSubmit(code);
    setDigits(emptyCode());
    setAttempt((current) => current + 1);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    submit(digits.join(""));
  }

  if (useRecovery) {
    return (
      <AuthCard headerClassName="items-center text-center" title="Use a recovery code" plain
        description={`Enter one of the recovery codes you saved for ${email}. Each code works once.`}>
        <form onSubmit={submitRecovery} noValidate aria-busy={pending} className="flex flex-col gap-5">
          {error && <AuthBanner title="Couldn’t verify the code">{error}</AuthBanner>}
          <AuthField id="recovery-code" label="Recovery code" value={recovery} placeholder="ABCDE-FGH23" autoComplete="one-time-code"
            autoCapitalize="characters" spellCheck={false} maxLength={24} disabled={pending}
            onChange={(event) => setRecovery(event.currentTarget.value)} />
          <AuthSubmit loading={pending} loadingLabel="Verifying…" disabled={recovery.trim() === ""}>Verify and sign in</AuthSubmit>
          <button type="button" onClick={() => setUseRecovery(false)} disabled={pending}
            className="mx-auto rounded text-sm font-semibold text-burnt hover:text-burnt-dark hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burnt/40 disabled:opacity-50">
            Use my authenticator app instead
          </button>
        </form>
      </AuthCard>
    );
  }

  return (
    <AuthCard headerClassName="items-center text-center" title="Two-step verification" plain
      description={`Open your authenticator app and enter the 6-digit code for ${email}.`}>
      <form onSubmit={handleSubmit} noValidate aria-busy={pending} className="flex flex-col gap-5">
        {error && <AuthBanner title="Couldn’t verify the code">{error}</AuthBanner>}
        <CustomerVerificationCode key={attempt} label="6-digit code from your app" hideLabel digits={digits} disabled={pending}
          onChange={(next) => {
            setDigits(next);
            if (next.join("").length === REGISTRATION_CODE_LENGTH) submit(next.join(""));
          }} />
        <AuthSubmit loading={pending} loadingLabel="Verifying…" disabled={digits.join("").length !== REGISTRATION_CODE_LENGTH}>
          Verify and sign in
        </AuthSubmit>
        <button type="button" onClick={() => setUseRecovery(true)} disabled={pending}
          className="mx-auto rounded text-sm font-semibold text-burnt hover:text-burnt-dark hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burnt/40 disabled:opacity-50">
          Lost your app? Use a recovery code
        </button>
        {/* a quiet text link, so it cannot be mistaken for the main button */}
        <button type="button" onClick={onBack} disabled={pending}
          className="mx-auto rounded text-sm font-semibold text-burnt hover:text-burnt-dark hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burnt/40 disabled:opacity-50">
          Not you? Use a different account
        </button>
      </form>
    </AuthCard>
  );
}
