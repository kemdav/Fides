"use client";

import { useState, type FormEventHandler, type ReactElement } from "react";
import { Checkbox } from "@/components/admin/primitives";
import {
  AuthBanner,
  AuthCard,
  AuthField,
  AuthFootnote,
  AuthPasswordField,
  AuthSubmit,
  AuthTextLink,
  authButtonClass,
} from "@/components/auth/auth-ui";
import { buttonClasses } from "@/components/ui";
import type {
  CustomerLoginFieldErrors,
  CustomerLoginStatus,
} from "./customer-login-types";

export type CustomerLoginCardProps = {
  businessName: string;
  status?: CustomerLoginStatus;
  /** keeps the typed email between submits */
  email?: string;
  fieldErrors?: CustomerLoginFieldErrors;
  /** form action (e.g. from useActionState) or a submit handler */
  action?: (formData: FormData) => void | Promise<void>;
  onSubmit?: FormEventHandler<HTMLFormElement>;
  forgotPasswordHref: string;
  createAccountHref: string;
  onResendVerification?: () => void;
  onBackToSignIn?: () => void;
  className?: string;
  /** render without the white card surface (full-page layout) */
  plain?: boolean;
};

const cardHeader = {
  headerClassName: "items-center text-center",
} as const;

export function CustomerLoginCard({
  businessName,
  status = "default",
  email,
  fieldErrors,
  action,
  onSubmit,
  forgotPasswordHref,
  createAccountHref,
  onResendVerification,
  onBackToSignIn,
  className,
  plain = false,
}: CustomerLoginCardProps): ReactElement {
  const [remember, setRemember] = useState(false);
  const description = `Sign in to book your next visit at ${businessName}.`;

  if (status === "verification-sent") {
    return (
      <AuthCard {...cardHeader} title="Welcome back" description={description} className={className} plain={plain}>
        <AuthBanner tone="warning" title="Check your email">
          If eligible, you’ll receive a verification email. Check your inbox and spam folder.
        </AuthBanner>
        <button type="button" onClick={onBackToSignIn} className={authButtonClass}>
          Back to sign in
        </button>
      </AuthCard>
    );
  }

  const submitting = status === "submitting";
  const locked = status === "rate-limited";
  const invalid = status === "invalid-credentials";
  const unverified = status === "unverified-email";
  const errors = status === "field-error" ? fieldErrors : undefined;
  const inputsDisabled = submitting || locked;

  return (
    <AuthCard {...cardHeader} title="Welcome back" description={description} className={className} plain={plain}>
      <form action={action} onSubmit={onSubmit} noValidate aria-busy={submitting} className="flex flex-col gap-5">
        {invalid ? (
          <AuthBanner title="Email or password is incorrect">
            Check your details and try again, or reset your password.
          </AuthBanner>
        ) : null}
        {locked ? (
          <AuthBanner tone="warning" title="Too many sign-in attempts">
            Please wait before trying again. Your account is temporarily rate-limited.
          </AuthBanner>
        ) : null}
        {unverified ? (
          <AuthBanner tone="warning" title="Verify your email to continue">
            Your email address hasn’t been verified yet. Check your inbox for the verification link, or send a new one.
          </AuthBanner>
        ) : null}

        <AuthField
          id="customer-login-email"
          name="email"
          type="email"
          label="Email address"
          placeholder="you@example.com"
          autoComplete="email"
          required
          defaultValue={email}
          disabled={inputsDisabled}
          error={errors?.email}
        />
        <AuthPasswordField
          id="customer-login-password"
          name="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          required
          disabled={inputsDisabled}
          error={errors?.password}
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Checkbox
            checked={remember}
            onChange={setRemember}
            tone="brand"
            label={<span className="text-xs text-subtle">Remember me</span>}
          />
          {/* the shared checkbox is controlled, so post its value like a native checkbox would */}
          {remember ? <input type="hidden" name="remember" value="on" /> : null}
          <AuthTextLink href={forgotPasswordHref}>Forgot password?</AuthTextLink>
        </div>

        {locked ? (
          <AuthSubmit disabled>Try again later</AuthSubmit>
        ) : (
          <AuthSubmit loading={submitting}>{invalid ? "Try again" : "Sign in"}</AuthSubmit>
        )}

        {unverified ? (
          <button
            type="button"
            onClick={onResendVerification}
            className={buttonClasses({ variant: "brand-outline", size: "form", className: "w-full rounded-md" })}
          >
            Resend verification email
          </button>
        ) : null}
      </form>

      <AuthFootnote>
        New here? <AuthTextLink href={createAccountHref}>Create an account</AuthTextLink>
      </AuthFootnote>
    </AuthCard>
  );
}
