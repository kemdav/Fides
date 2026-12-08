"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent, ReactElement } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
<<<<<<< HEAD
import { completeCustomerRegistration, sendCustomerRegistrationCode } from "@/app/(site)/[slug]/register/actions";
import { AuthBanner, AuthCard, AuthField, AuthFootnote, AuthPasswordField, AuthSubmit, AuthTextLink } from "@/components/auth/auth-ui";
import { PasswordRequirements } from "@/components/auth/password-requirements";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { PageLoading } from "@/components/ui/page-loading";
import { Spinner } from "@/components/ui/spinner";
import { customerRegistrationSchema } from "@/features/customer-registration/schema";
import type { CustomerRegistrationInput } from "@/features/customer-registration/schema";
import { staffPasswordSchema } from "@/lib/merchant/staff-password";
import { REGISTRATION_CODE_LENGTH } from "@/lib/registration/options";
import { fieldErrorsFrom } from "@/lib/result";
import type { FieldErrors } from "@/lib/result";
import { customerDashboardPath, tenantLoginPath } from "@/lib/tenant/login-path";
import { isWebsitePhone, normalizeWebsitePhone, WEBSITE_PHONE_MAX_DIGITS, WEBSITE_PHONE_PREFIX } from "@/lib/website-phone";
import { useTenant } from "@/providers/tenant-provider";
import { CustomerAuthShell } from "./customer-auth-shell";
import { CustomerVerificationCode } from "./customer-verification-code";

export type CustomerRegisterViewProps = { slug: string };

export function CustomerRegisterView({ slug }: CustomerRegisterViewProps): ReactElement {
  const { businessName } = useTenant();
  const router = useRouter();
  const loginHref = tenantLoginPath(slug, customerDashboardPath(slug)) + "&audience=customer";
  const [details, setDetails] = useState<CustomerRegistrationInput | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [phone, setPhone] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [password, setPassword] = useState("");
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [codeDigits, setCodeDigits] = useState(() => Array.from({ length: REGISTRATION_CODE_LENGTH }, () => ""));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState<"send" | "verify" | null>(null);
  const [retryAt, setRetryAt] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [resent, setResent] = useState(false);
  const requestPending = useRef(false);
  const code = codeDigits.join("");
  const codeComplete = code.length === REGISTRATION_CODE_LENGTH;
  const showPasswordRequirements = password.length > 0 && (
    passwordFocused || !staffPasswordSchema.safeParse(password).success
  );

  useEffect(() => {
    if (!retryAt) return;
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((retryAt - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining === 0) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [retryAt]);

  async function sendCode(input: CustomerRegistrationInput): Promise<void> {
    if (requestPending.current) return;
    requestPending.current = true;
    setDetails(input);
    setPasswordFocused(false);
    setBusy("send");
    setMessage("");
    setErrors({});
    setResent(false);
    try {
      const result = await sendCustomerRegistrationCode({ slug, email: input.email, acceptTerms: input.acceptTerms });
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        setMessage(result.error);
        return;
      }
      setCodeDigits(Array.from({ length: REGISTRATION_CODE_LENGTH }, () => ""));
      setResent(verifying);
      setRetryAt(result.value.retryAt);
      setSecondsLeft(Math.max(0, Math.ceil((result.value.retryAt - Date.now()) / 1000)));
      setVerifying(true);
    } catch {
      setMessage("We couldn’t send your verification code. Try again.");
    } finally {
      requestPending.current = false;
      setBusy(null);
    }
  }

  function submitDetails(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = customerRegistrationSchema.safeParse({
      ...Object.fromEntries(form),
      slug,
      acceptTerms,
      phone: phone ? WEBSITE_PHONE_PREFIX + phone : "",
    });
    if (!parsed.success) {
      setErrors(fieldErrorsFrom(parsed.error.issues));
      setMessage("");
      return;
    }
    void sendCode(parsed.data);
  }
=======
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
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577

  async function verify(submittedCode: string): Promise<void> {
    if (!details || submittedCode.length !== REGISTRATION_CODE_LENGTH || requestPending.current) return;
    requestPending.current = true;
    setBusy("verify");
    setMessage("");
    setErrors({});
    setResent(false);
    try {
      const result = await completeCustomerRegistration(details, submittedCode);
      if (result.ok) {
        setDetails(null);
        setPassword("");
        setConfirmation("");
        router.replace(loginHref + "&" + new URLSearchParams({ message: "Your account is ready. Sign in to continue." }));
        return;
      }
      setErrors(result.fieldErrors ?? {});
      if (!result.fieldErrors?.code) setMessage(result.error);
    } catch {
      setMessage("We couldn’t create your account. Try again.");
    }
    requestPending.current = false;
    setBusy(null);
  }

  function clearError(field: string): void {
    setErrors((current) => ({ ...current, [field]: "" }));
  }

  if (busy === "send") return <PageLoading />;

  return (
    <CustomerAuthShell businessName={businessName} homeHref={`/${slug}`}>
      <div className="w-full max-w-md">
        <AuthCard plain={!verifying} title={verifying ? "Verify your email" : "Create your account"}
          className={verifying ? "px-4 sm:px-9" : undefined}
          headerClassName={verifying ? "text-center" : undefined}
          description={verifying ? undefined : `Book your next visit at ${businessName}.`}>
          {message && <AuthBanner title={message} />}
          {verifying ? (
            <form key="verification" onSubmit={(event) => { event.preventDefault(); void verify(code); }} noValidate aria-busy={busy !== null} className="flex min-w-0 flex-col gap-5">
              <div className="flex min-w-0 flex-col items-center text-center">
                <p role={resent ? "status" : undefined} className="w-full text-sm leading-5 text-subtle">
                  {resent ? "We sent a new code to" : "Enter the code we sent to"}
                  <strong className="mt-1 block wrap-anywhere font-semibold text-ink">{details?.email}</strong>
                </p>
                <Button suppressHydrationWarning variant="ghost" size="sm" className="mt-1 cursor-pointer text-burnt hover:text-burnt-dark" type="button" disabled={busy !== null} onClick={() => {
                  setVerifying(false);
                  setMessage("");
                  setErrors({});
                }}>Wrong email? <span className="underline underline-offset-4">change it</span></Button>
              </div>
              <CustomerVerificationCode key={retryAt} digits={codeDigits} error={errors.code} disabled={busy !== null}
                onChange={(digits) => {
                  setCodeDigits(digits);
                  clearError("code");
                  if (digits.join("").length === REGISTRATION_CODE_LENGTH) void verify(digits.join(""));
                }} />
              <AuthSubmit suppressHydrationWarning loading={busy === "verify"} loadingLabel="Creating account…" disabled={busy !== null || !codeComplete}>
                Create account
              </AuthSubmit>
              {busy === "verify" && <p role="status" aria-live="polite" className="flex items-center justify-center gap-2 text-sm text-subtle">
                <Spinner className="size-4" />
                Checking code…
              </p>}
              <div className="flex flex-col items-center border-t border-hairline pt-3 text-center">
                <p className="text-sm text-subtle">Didn’t get the code?</p>
                <Button suppressHydrationWarning variant="ghost" type="button" disabled={busy !== null || secondsLeft > 0}
                  aria-describedby={secondsLeft > 0 ? "customer-code-cooldown" : undefined}
                  onClick={() => { if (details) void sendCode(details); }}>
                  Resend code
                </Button>
                {secondsLeft > 0 && <p id="customer-code-cooldown" className="text-xs tabular-nums text-muted">
                  Resend available in {secondsLeft}s
                </p>}
              </div>
            </form>
          ) : (
            <form key="details" onSubmit={submitDetails} noValidate aria-busy={busy !== null} className="mt-1 flex flex-col gap-5">
              <AuthField suppressHydrationWarning id="customer-register-name" name="fullName" label="Full name" placeholder="Juan Dela Cruz"
                autoComplete="name" defaultValue={details?.fullName} maxLength={120} required disabled={busy !== null}
                error={errors.fullName} onChange={() => clearError("fullName")} />
              <AuthField suppressHydrationWarning id="customer-register-email" name="email" type="email" label="Email address"
                placeholder="juandelacruz@gmail.com" autoComplete="email" defaultValue={details?.email}
                maxLength={254} required disabled={busy !== null} error={errors.email} onChange={() => clearError("email")} />
              <AuthField suppressHydrationWarning id="customer-register-phone" name="phone" type="tel" label="Phone number (optional)"
                prefixText={WEBSITE_PHONE_PREFIX} className="pl-14" placeholder="9171234567"
                autoComplete="tel-national" inputMode="numeric" pattern="[0-9]*" maxLength={WEBSITE_PHONE_MAX_DIGITS}
                value={phone} required={false} disabled={busy !== null} error={errors.phone}
                onChange={(event) => {
                  setPhone(event.currentTarget.value.replace(/\D/g, "").slice(0, WEBSITE_PHONE_MAX_DIGITS));
                  clearError("phone");
                }}
                onPaste={(event) => {
                  const pasted = normalizeWebsitePhone(event.clipboardData.getData("text"));
                  if (!pasted.startsWith(WEBSITE_PHONE_PREFIX) || !isWebsitePhone(pasted)) return;
                  event.preventDefault();
                  setPhone(pasted.slice(WEBSITE_PHONE_PREFIX.length));
                  clearError("phone");
                }} />
              <div className="flex flex-col gap-2">
                <AuthPasswordField suppressHydrationWarning id="customer-register-password" name="password" label="Create password"
                  placeholder="Enter your password" autoComplete="new-password" required disabled={busy !== null}
                  value={password} error={errors.password} aria-describedby={showPasswordRequirements ? "customer-password-help" : undefined}
                  onFocus={() => setPasswordFocused(true)} onBlur={() => setPasswordFocused(false)}
                  onChange={(event) => { setPassword(event.target.value); setErrors((current) => ({ ...current, password: "", confirmPassword: "" })); }} />
                {showPasswordRequirements && <PasswordRequirements id="customer-password-help" password={password} />}
              </div>
              <AuthPasswordField suppressHydrationWarning id="customer-register-confirm-password" name="confirmPassword" label="Confirm password"
                placeholder="Re-enter your password" autoComplete="new-password" required disabled={busy !== null}
                value={confirmation}
                error={confirmation && confirmation !== password ? "Passwords do not match." : errors.confirmPassword}
                onChange={(event) => { setConfirmation(event.target.value); clearError("confirmPassword"); }} />
              <div className="flex flex-col gap-1">
                <Checkbox suppressHydrationWarning align="start" name="acceptTerms" required checked={acceptTerms} disabled={busy !== null}
                  aria-invalid={Boolean(errors.acceptTerms)}
                  aria-describedby={errors.acceptTerms ? "customer-register-terms-error" : undefined}
                  onChange={(checked) => { setAcceptTerms(checked); clearError("acceptTerms"); }}
                  label={<span>
                    I agree to the <Link href="/#contact" target="_blank" className="font-semibold text-burnt underline">Terms of Service</Link>
                    {" and "}<Link href="/#contact" target="_blank" className="font-semibold text-burnt underline">Privacy Policy</Link>.
                  </span>} />
                {errors.acceptTerms && <p id="customer-register-terms-error" role="alert" className="text-sm text-danger-text">{errors.acceptTerms}</p>}
              </div>
              <AuthSubmit suppressHydrationWarning disabled={busy !== null}>Continue</AuthSubmit>
            </form>
          )}
          {!verifying && <AuthFootnote>Already have an account? <AuthTextLink href={loginHref}>Sign in</AuthTextLink></AuthFootnote>}
        </AuthCard>
      </div>
<<<<<<< HEAD
=======
      <CustomerVerificationSentModal open={sent} onClose={() => setSent(false)} onBackToSignIn={() => router.push(loginHref)} />
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577
    </CustomerAuthShell>
  );
}
