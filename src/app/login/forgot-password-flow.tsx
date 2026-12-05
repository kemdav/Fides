"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useState, useTransition, type FormEvent } from "react";
import { resetPasswordAction, sendResetCodeAction, verifyResetCodeAction } from "@/app/actions/password-reset";
import { Icon } from "@/components/admin/icon";
import { AuthBanner, AuthField, AuthSubmit, authButtonClass } from "@/components/auth/auth-ui";
import { Modal } from "@/components/ui";
import { checkPassword } from "@/lib/registration/schema";
import { LoginCard } from "./login-card";
import { LoginPasswordField } from "./login-password-field";
import { EMAIL_FORMAT_MESSAGE } from "./login-status";

type Step = "email" | "code" | "password" | "done";

const RESEND_SECONDS = 45;
const textButton =
  "rounded text-xs font-semibold text-burnt hover:text-burnt-dark hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burnt/40 disabled:text-subtle disabled:no-underline";

export function ForgotPasswordFlow({ initialEmail, onBackToSignIn }: { initialEmail: string; onBackToSignIn: () => void }) {
  const router = useRouter();
  const sentTitleId = useId();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [sentOpen, setSentOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const checks = checkPassword(password);
  const fieldError = error?.startsWith("Enter ") ? (error === "Enter a valid email address." ? EMAIL_FORMAT_MESSAGE : error) : undefined;
  const bannerError = error && !fieldError ? error : null;
  const banner = bannerError ? <AuthBanner title={bannerError} /> : null;

  function submit(action: () => void) {
    return (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      action();
    };
  }

  function sendCode(resend = false) {
    setError(null);
    startTransition(async () => {
      const result = await sendResetCodeAction(email);
      if (!result.ok) return setError(result.error);
      setCooldown(RESEND_SECONDS);
      if (resend) {
        setCode("");
        setStep("code");
      } else {
        setSentOpen(true);
      }
    });
  }

  function verify() {
    setError(null);
    if (code.trim().length !== 4) return setError("Enter the 4-character code from your email.");
    startTransition(async () => {
      const result = await verifyResetCodeAction(email, code);
      if (!result.ok) return setError(result.error);
      setToken(result.token);
      setStep("password");
    });
  }

  function savePassword() {
    setError(null);
    if (!password) return setError("Enter a new password.");
    if (!checks.length || !checks.mixedCase || !checks.unique) return setError("Password does not meet all the requirements.");
    if (password !== confirm) return setError("Passwords do not match.");
    startTransition(async () => {
      const result = await resetPasswordAction(email, token, password, confirm);
      if (!result.ok) return setError(result.error);
      setStep("done");
      window.setTimeout(() => {
        router.push("/login?message=" + encodeURIComponent("Your password has been updated. Please log in with your new password."));
        onBackToSignIn();
      }, 1200);
    });
  }

  return (
    <>
      {step === "email" ? (
        <LoginCard
          title="Reset your password"
          description="Enter your email to receive a password reset link."
          top={
            <button type="button" onClick={onBackToSignIn} className={`${textButton} -ml-1 inline-flex w-fit items-center gap-2 px-1 py-1 font-normal`}>
              <Icon name="arrow-left" weight="medium" className="size-4" /> Back to login
            </button>
          }
        >
          <form noValidate onSubmit={submit(() => sendCode())} aria-busy={pending} className="flex flex-col gap-5">
            {banner}
            <AuthField
              id="forgot-email"
              type="email"
              label="Email address"
              placeholder="owner@example.com"
              autoComplete="email"
              required
              disabled={pending}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              error={fieldError}
            />
            <AuthSubmit loading={pending} loadingLabel="Sending…">
              Send reset link
            </AuthSubmit>
          </form>
          <p className="text-xs text-subtle">Reset links are sent only for accounts eligible for this portal.</p>
        </LoginCard>
      ) : null}

      {step === "code" ? (
        <LoginCard
          title="Enter your code"
          description={`If ${email} is registered, a 4-character code is on its way. It expires in 10 minutes.`}
        >
          <form noValidate onSubmit={submit(verify)} aria-busy={pending} className="flex flex-col gap-5">
            <AuthField
              id="reset-code"
              label="4-character code"
              inputMode="text"
              autoComplete="one-time-code"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={4}
              required
              disabled={pending}
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/[^A-Za-z0-9]/g, "").toUpperCase())}
              placeholder="A1B2"
              className="h-14! text-center font-mono text-2xl font-bold uppercase tracking-[0.5em]"
              error={fieldError}
            />
            {banner}
            <AuthSubmit loading={pending} loadingLabel="Verifying…">
              Verify code
            </AuthSubmit>
            <div className="flex items-center justify-between gap-3">
              <button type="button" disabled={pending} onClick={() => { setError(null); setStep("email"); }} className={textButton}>
                Change email
              </button>
              <button type="button" disabled={pending || cooldown > 0} onClick={() => sendCode(true)} className={textButton}>
                {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
              </button>
            </div>
          </form>
        </LoginCard>
      ) : null}

      {step === "password" ? (
        <LoginCard title="Set a new password" description="Your code was verified. Choose a new password for your account.">
          <form noValidate onSubmit={submit(savePassword)} aria-busy={pending} className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <LoginPasswordField
                id="new-password"
                label="New password"
                fieldLabel="new password"
                autoComplete="new-password"
                disabled={pending}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <ul className="flex flex-col gap-1 text-xs">
                {[
                  [checks.length, "More than 6 characters"],
                  [checks.mixedCase, "Upper and lower case letters"],
                  [checks.unique, "At least one number or symbol"],
                ].map(([ok, label]) => (
                  <li key={String(label)} className={ok ? "text-success" : "text-subtle"}>
                    {ok ? "✓" : "○"} {label}
                  </li>
                ))}
              </ul>
            </div>
            <LoginPasswordField
              id="confirm-new-password"
              label="Confirm new password"
              fieldLabel="confirm new password"
              autoComplete="new-password"
              disabled={pending}
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
            />
            {banner}
            <AuthSubmit loading={pending} loadingLabel="Saving…">
              Save new password
            </AuthSubmit>
          </form>
        </LoginCard>
      ) : null}

      {step === "done" ? (
        <LoginCard title="Password updated" description="Taking you back to the login page…">
          <p role="status" className="sr-only">
            Password updated
          </p>
        </LoginCard>
      ) : null}

      <Modal
        open={sentOpen}
        onClose={() => setSentOpen(false)}
        unstyled
        labelledBy={sentTitleId}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[min(30rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl sm:p-8"
      >
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-3">
            <h2 id={sentTitleId} className="font-display text-2xl text-ink">
              Check your email
            </h2>
            <p className="text-sm/6 text-subtle">
              If an eligible account exists, you’ll receive a link to reset your password. Check your inbox and spam folder.
            </p>
          </div>
          <button type="button" onClick={onBackToSignIn} className={authButtonClass}>
            Back to sign in
          </button>
          <button
            type="button"
            onClick={() => {
              setSentOpen(false);
              setCode("");
              setStep("code");
            }}
            className={`${textButton} mx-auto`}
          >
            I have a code
          </button>
        </div>
      </Modal>
    </>
  );
}
