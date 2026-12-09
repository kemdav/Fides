"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { login, type LoginState } from "@/app/actions/auth";
import { ForgotPasswordFlow } from "@/components/auth/forgot-password-flow";
import { LegalLinks } from "@/components/legal/legal-links";
import { LoginShell } from "./login-shell";
import { statusFromResult, type LoginStatus } from "./login-status";
import { SignInCard } from "./sign-in-card";

const initialState: LoginState = { error: null, email: "" };

export function LoginForm({
  queryError,
  queryMessage,
  redirectTo,
  staffSignInHref,
  initialStatus,
}: {
  queryError: string | null;
  queryMessage: string | null;
  redirectTo: string;
  staffSignInHref: string;
  initialStatus?: LoginStatus;
}) {
  const [state, action, pending] = useActionState(login, initialState);
  const [forgot, setForgot] = useState<{ open: boolean; email: string }>({ open: false, email: "" });
  const [dismissed, setDismissed] = useState<LoginState | null>(null);
  const [override, setOverride] = useState<LoginStatus | null>(initialStatus ?? null);
  const [formKey, setFormKey] = useState(0);

  const status: LoginStatus = pending
    ? "loading"
    : override ?? (dismissed === state ? "default" : statusFromResult(state.error, !!state.fieldErrors));

  function backToSignIn() {
    setOverride(null);
    setDismissed(state);
    setForgot((current) => ({ ...current, open: false }));
  }

  function useAnotherAccount() {
    backToSignIn();
    setFormKey((key) => key + 1);
  }

  const footer = (
    <div className="mt-5 flex flex-col items-center gap-1 text-xs text-subtle lg:absolute lg:inset-x-0 lg:top-full">
      <p>
        Invited staff?{" "}
        <Link href={staffSignInHref} className="font-semibold text-burnt hover:text-burnt-dark hover:underline">
          Staff sign-in
        </Link>
      </p>
      <p>
        New to Fides?{" "}
        <Link href="/register" className="font-semibold text-burnt hover:text-burnt-dark hover:underline">
          Create an account
        </Link>
      </p>
      <LegalLinks className="justify-center" linkClassName="hover:text-ink" />
    </div>
  );

  return (
    <>
      <LoginShell>
        <div className="relative w-full max-w-[520px]">
          <SignInCard
            key={formKey}
            status={status}
            email={dismissed === state && formKey > 0 ? "" : state.email}
            fieldErrors={state.fieldErrors}
            errorMessage={state.error}
            queryMessage={queryMessage}
            queryError={queryError}
            redirectTo={redirectTo}
            action={action}
            autoFocusEmail={formKey > 0}
            onForgotPassword={(email) => setForgot({ open: true, email })}
            onBackToSignIn={backToSignIn}
            onUseAnotherAccount={useAnotherAccount}
            onResendVerification={() => setOverride("check-email")}
          />
          {footer}
        </div>
      </LoginShell>
      <ForgotPasswordFlow
        open={forgot.open}
        initialEmail={forgot.email}
        onClose={() => setForgot((current) => ({ ...current, open: false }))}
      />
    </>
  );
}
