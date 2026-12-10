"use client";

import { useState, type FormEvent, type ReactElement } from "react";
import { AuthBanner, AuthCard, AuthSubmit } from "@/components/auth/auth-ui";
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
        {/* a quiet text link, so it cannot be mistaken for the main button */}
        <button type="button" onClick={onBack} disabled={pending}
          className="mx-auto rounded text-sm font-semibold text-burnt hover:text-burnt-dark hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burnt/40 disabled:opacity-50">
          Not you? Use a different account
        </button>
      </form>
    </AuthCard>
  );
}
