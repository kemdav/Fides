"use client";

import { useState } from "react";
import { Icon } from "@/components/admin/icon";
import { AuthBanner, AuthField, AuthSubmit, authButtonClass } from "@/components/auth/auth-ui";
import { Checkbox } from "@/components/ui/checkbox";
import type { LoginFieldErrors } from "@/lib/validations/auth";
import { LoginCard } from "./login-card";
import { LoginPasswordField } from "./login-password-field";
import { BANNER_COPY, emailFieldMessage, type LoginStatus } from "./login-status";

export type SignInCardProps = {
  status: LoginStatus;
  email: string;
  fieldErrors?: LoginFieldErrors;
  errorMessage: string | null;
  queryMessage: string | null;
  queryError: string | null;
  redirectTo: string;
  action: (formData: FormData) => void;
  autoFocusEmail: boolean;
  onForgotPassword: (email: string) => void;
  onBackToSignIn: () => void;
  onUseAnotherAccount: () => void;
  onResendVerification: () => void;
};

const linkButton =
  "rounded text-xs text-burnt hover:text-burnt-dark hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burnt/40";

function readEmail(form: HTMLFormElement | null): string {
  const value = form ? new FormData(form).get("email") : null;
  return typeof value === "string" ? value.trim() : "";
}

export function SignInCard({
  status,
  email,
  fieldErrors,
  errorMessage,
  queryMessage,
  queryError,
  redirectTo,
  action,
  autoFocusEmail,
  onForgotPassword,
  onBackToSignIn,
  onUseAnotherAccount,
  onResendVerification,
}: SignInCardProps) {
  const [remember, setRemember] = useState(false);
  const loading = status === "loading";
  const locked = status === "rate-limited";
  const fieldsDisabled = loading || locked;
  const banner = BANNER_COPY[status];
  const errors = status === "field-error" ? fieldErrors : undefined;

  const notices = (
    <>
      {queryMessage ? (
        <div role="status" className="flex gap-2.5 rounded-md bg-wash p-3 text-success-deep">
          <Icon name="check-circle" className="mt-px size-5 shrink-0" />
          <p className="text-sm font-semibold">{queryMessage}</p>
        </div>
      ) : null}
      {queryError ? <AuthBanner title={queryError} /> : null}
    </>
  );

  if (status === "check-email" && banner) {
    return (
      <LoginCard eyebrow="Service provider" title="Welcome back" description="Sign in to manage your business on Fides.">
        <AuthBanner tone={banner.tone} title={banner.title}>
          {banner.body}
        </AuthBanner>
        <button type="button" onClick={onBackToSignIn} className={authButtonClass}>
          Back to sign in
        </button>
      </LoginCard>
    );
  }

  return (
    <LoginCard eyebrow="Service provider" title="Welcome back" description="Sign in to manage your business on Fides.">
      <form action={action} noValidate aria-busy={loading} className="flex flex-col gap-5">
        <input type="hidden" name="redirect" value={redirectTo} />
        {notices}
        {banner ? (
          <AuthBanner tone={banner.tone} title={banner.title}>
            {banner.body}
          </AuthBanner>
        ) : null}
        {status === "error" && errorMessage ? <AuthBanner title={errorMessage} /> : null}

        <AuthField
          id="email"
          name="email"
          type="email"
          label="Email address"
          placeholder="owner@example.com"
          autoComplete="email"
          required
          autoFocus={autoFocusEmail}
          defaultValue={email}
          disabled={fieldsDisabled}
          error={emailFieldMessage(errors?.email)}
        />
        <LoginPasswordField
          id="password"
          name="password"
          label="Password"
          autoComplete="current-password"
          placeholder="Enter your password"
          required
          disabled={fieldsDisabled}
          error={errors?.password}
        />

        <div className="-mb-1 flex flex-wrap items-center justify-between gap-3">
          <Checkbox
            checked={remember}
            onChange={setRemember}
            disabled={fieldsDisabled}
            className="[&_input]:border-burnt"
            label={<span className="text-xs text-subtle">Remember me</span>}
          />
          {remember ? <input type="hidden" name="remember" value="on" /> : null}
          <button type="button" onClick={(event) => onForgotPassword(readEmail(event.currentTarget.form))} className={linkButton}>
            Forgot password?
          </button>
        </div>

        {status === "wrong-account" ? (
          <button type="button" onClick={onUseAnotherAccount} className={authButtonClass}>
            Use another account
          </button>
        ) : status === "suspended" ? (
          <button type="button" onClick={onBackToSignIn} className={authButtonClass}>
            Back to sign in
          </button>
        ) : status === "unverified-email" ? (
          <button type="button" onClick={onResendVerification} className={authButtonClass}>
            Resend verification email
          </button>
        ) : locked ? (
          <AuthSubmit disabled>Try again later</AuthSubmit>
        ) : (
          <AuthSubmit loading={loading}>{status === "invalid-credentials" ? "Try again" : "Sign in"}</AuthSubmit>
        )}
      </form>
    </LoginCard>
  );
}
