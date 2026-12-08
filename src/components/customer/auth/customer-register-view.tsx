"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent, type ReactElement } from "react";
import { confirmSignupAction, requestSignupCodeAction } from "@/app/actions/customer-signup";
import {
  AuthCard,
  AuthField,
  AuthFootnote,
  AuthPasswordField,
  AuthSubmit,
  AuthTextLink,
} from "@/components/auth/auth-ui";
import { Button } from "@/components/ui/button";
import { signupDetailsSchema } from "@/features/customer-signup/schema";
import type { SignupInput } from "@/features/customer-signup/schema";
import { fieldErrorsFrom } from "@/lib/result";
import type { FieldErrors } from "@/lib/result";
import { tenantLoginPath } from "@/lib/tenant/login-path";
import { useTenant } from "@/providers/tenant-provider";
import { CustomerAuthShell } from "./customer-auth-shell";
import { CustomerVerificationSentModal } from "./customer-check-email-modal";
import { MIN_PASSWORD_LENGTH } from "./customer-auth-validation";

export type CustomerRegisterViewProps = {
  slug: string;
};

const EMPTY = { fullName: "", email: "", password: "", confirmPassword: "" };

export function CustomerRegisterView({ slug }: CustomerRegisterViewProps): ReactElement {
  const tenant = useTenant();
  const loginHref = tenantLoginPath(slug);
  const [values, setValues] = useState(EMPTY);
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"details" | "code">("details");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [sent, setSent] = useState(false);
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const input: SignupInput = { slug, ...values };

  function change(name: keyof typeof EMPTY, value: string): void {
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: "" }));
    setError("");
  }

  function sendCode(resend: boolean): void {
    startTransition(async () => {
      const result = await requestSignupCodeAction(input);
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        setError(result.error);
        return;
      }
      setError("");
      setNotice(resend ? "We sent a new code." : "");
      setStep("code");
      if (!resend) setSent(true);
    });
  }

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (step === "details") {
      const parsed = signupDetailsSchema.safeParse(input);
      if (!parsed.success) {
        setErrors(fieldErrorsFrom(parsed.error.issues));
        return;
      }
      sendCode(false);
      return;
    }
    startTransition(async () => {
      // success signs in and leaves this page, so only a failure comes back
      const result = await confirmSignupAction(input, code);
      if (result && !result.ok) {
        setNotice("");
        setError(result.error);
      }
    });
  }

  const field = (name: keyof typeof EMPTY) => ({
    name,
    value: values[name],
    onChange: (event: FormEvent<HTMLInputElement>) => change(name, event.currentTarget.value),
    required: true,
    error: errors[name] || undefined,
  });

  return (
    <CustomerAuthShell businessName={tenant.businessName} homeHref={`/${slug}`}>
      <div className="w-full max-w-md">
        <AuthCard
          plain
          title={step === "details" ? "Create your account" : "Check your email"}
          description={step === "details"
            ? `Book your next visit at ${tenant.businessName}.`
            : `Enter the six-digit code we sent to ${values.email.trim()}.`}
        >
          <form onSubmit={submit} noValidate className="mt-1 flex flex-col gap-5">
            {step === "details" ? (
              <>
                <AuthField id="customer-register-name" label="Full name" placeholder="Your full name" autoComplete="name" {...field("fullName")} />
                <AuthField id="customer-register-email" type="email" label="Email address" placeholder="you@example.com" autoComplete="email" {...field("email")} />
                <AuthPasswordField id="customer-register-password" placeholder="Create a password" autoComplete="new-password" {...field("password")} />
                <AuthPasswordField id="customer-register-confirm-password" label="Confirm password" placeholder="Re-enter your password"
                  autoComplete="new-password" {...field("confirmPassword")} />
                <p className="text-xs text-subtle">
                  Use at least {MIN_PASSWORD_LENGTH} characters, with an uppercase letter, a lowercase letter and a number.
                </p>
              </>
            ) : (
              <AuthField id="customer-register-code" name="code" label="Verification code" inputMode="numeric" autoComplete="one-time-code"
                maxLength={6} required value={code} autoFocus
                onChange={(event) => { setCode(event.currentTarget.value.replace(/\D/g, "")); setError(""); }} />
            )}
            {error ? <p role="alert" className="text-sm font-semibold text-danger-dark">{error}</p> : null}
            {notice ? <p role="status" className="text-sm text-muted">{notice}</p> : null}
            <AuthSubmit loading={pending} loadingLabel="Please wait…" disabled={step === "code" && code.length !== 6}>
              {step === "details" ? "Create account" : "Verify and continue"}
            </AuthSubmit>
            {step === "code" ? (
              <div className="flex flex-wrap justify-center gap-2">
                <Button variant="ghost" size="sm" disabled={pending} onClick={() => sendCode(true)}>Send a new code</Button>
                <Button variant="ghost" size="sm" disabled={pending} onClick={() => { setStep("details"); setCode(""); setError(""); setNotice(""); }}>
                  Change details
                </Button>
              </div>
            ) : null}
          </form>

          <p className="text-xs text-subtle">
            By creating an account, you agree to the Terms of Service and Privacy Policy.
          </p>
          <div className="pt-2">
            <AuthFootnote>
              Already have an account? <AuthTextLink href={loginHref}>Sign in</AuthTextLink>
            </AuthFootnote>
          </div>
        </AuthCard>
      </div>
      <CustomerVerificationSentModal open={sent} onClose={() => setSent(false)} onBackToSignIn={() => router.push(loginHref)} />
    </CustomerAuthShell>
  );
}
