"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent, ReactElement } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { completeCustomerRegistration, sendCustomerRegistrationCode } from "@/app/(site)/[slug]/register/actions";
import { AuthBanner, AuthCard, AuthField, AuthFootnote, AuthPasswordField, AuthSubmit, AuthTextLink } from "@/components/auth/auth-ui";
import { PasswordRequirements } from "@/components/auth/password-requirements";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { PageLoading } from "@/components/ui/page-loading";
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

  async function verify(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!details || !codeComplete || requestPending.current) return;
    requestPending.current = true;
    setBusy("verify");
    setMessage("");
    setErrors({});
    setResent(false);
    try {
      const result = await completeCustomerRegistration(details, code);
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
        <AuthCard plain title={verifying ? "Verify your email" : "Create your account"}
          description={verifying ? undefined : `Book your next visit at ${businessName}.`}>
          {message && <AuthBanner title={message} />}
          {verifying ? (
            <form key="verification" onSubmit={(event) => { void verify(event); }} noValidate aria-busy={busy !== null} className="flex flex-col gap-4">
              <p className="break-words text-sm text-subtle">
                {resent ? "A new code was sent to " : "We sent a six-digit code to "}
                <strong className="text-ink">{details?.email}</strong>.
              </p>
              <CustomerVerificationCode key={retryAt} digits={codeDigits} error={errors.code} disabled={busy !== null}
                onChange={(digits) => {
                  setCodeDigits(digits);
                  clearError("code");
                }} />
              <AuthSubmit loading={busy === "verify"} loadingLabel="Creating account…" disabled={busy !== null || !codeComplete}>
                Create account
              </AuthSubmit>
              <div className="flex flex-wrap justify-between gap-2">
                <Button variant="ghost" type="button" disabled={busy !== null} onClick={() => {
                  setVerifying(false);
                  setMessage("");
                  setErrors({});
                }}>Edit details</Button>
                <Button variant="ghost" type="button" disabled={busy !== null || secondsLeft > 0}
                  aria-describedby={secondsLeft > 0 ? "customer-code-cooldown" : undefined}
                  onClick={() => { if (details) void sendCode(details); }}>
                  Resend code
                </Button>
              </div>
              {secondsLeft > 0 && <p id="customer-code-cooldown" className="text-right text-xs text-muted">
                Resend available in {secondsLeft}s
              </p>}
            </form>
          ) : (
            <form key="details" onSubmit={submitDetails} noValidate aria-busy={busy !== null} className="mt-1 flex flex-col gap-5">
              <AuthField id="customer-register-name" name="fullName" label="Full name" placeholder="Juan Dela Cruz"
                autoComplete="name" defaultValue={details?.fullName} maxLength={120} required disabled={busy !== null}
                error={errors.fullName} onChange={() => clearError("fullName")} />
              <AuthField id="customer-register-email" name="email" type="email" label="Email address"
                placeholder="juandelacruz@gmail.com" autoComplete="email" defaultValue={details?.email}
                maxLength={254} required disabled={busy !== null} error={errors.email} onChange={() => clearError("email")} />
              <AuthField id="customer-register-phone" name="phone" type="tel" label="Phone number (optional)"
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
                <AuthPasswordField id="customer-register-password" name="password" label="Create password"
                  placeholder="Enter your password" autoComplete="new-password" required disabled={busy !== null}
                  value={password} error={errors.password} aria-describedby={showPasswordRequirements ? "customer-password-help" : undefined}
                  onFocus={() => setPasswordFocused(true)} onBlur={() => setPasswordFocused(false)}
                  onChange={(event) => { setPassword(event.target.value); setErrors((current) => ({ ...current, password: "", confirmPassword: "" })); }} />
                {showPasswordRequirements && <PasswordRequirements id="customer-password-help" password={password} />}
              </div>
              <AuthPasswordField id="customer-register-confirm-password" name="confirmPassword" label="Confirm password"
                placeholder="Re-enter your password" autoComplete="new-password" required disabled={busy !== null}
                value={confirmation}
                error={confirmation && confirmation !== password ? "Passwords do not match." : errors.confirmPassword}
                onChange={(event) => { setConfirmation(event.target.value); clearError("confirmPassword"); }} />
              <div className="flex flex-col gap-1">
                <Checkbox align="start" name="acceptTerms" required checked={acceptTerms} disabled={busy !== null}
                  aria-invalid={Boolean(errors.acceptTerms)}
                  aria-describedby={errors.acceptTerms ? "customer-register-terms-error" : undefined}
                  onChange={(checked) => { setAcceptTerms(checked); clearError("acceptTerms"); }}
                  label={<span>
                    I agree to the <Link href="/#contact" target="_blank" className="font-semibold text-burnt underline">Terms of Service</Link>
                    {" and "}<Link href="/#contact" target="_blank" className="font-semibold text-burnt underline">Privacy Policy</Link>.
                  </span>} />
                {errors.acceptTerms && <p id="customer-register-terms-error" role="alert" className="text-sm text-danger-text">{errors.acceptTerms}</p>}
              </div>
              <AuthSubmit disabled={busy !== null}>Continue</AuthSubmit>
            </form>
          )}
          <AuthFootnote>Already have an account? <AuthTextLink href={loginHref}>Sign in</AuthTextLink></AuthFootnote>
        </AuthCard>
      </div>
    </CustomerAuthShell>
  );
}
