"use client";

import { useState, type FormEvent } from "react";
import { adminResetPasswordAction, adminSendResetCodeAction } from "@/app/actions/admin-auth";
import { verifyResetCodeAction } from "@/app/actions/password-reset";
import { Icon } from "@/components/admin/icon";
import { AdminAuthShell } from "@/components/auth/admin-auth-shell";
import { AuthBanner, AuthCard, AuthField, AuthFootnote, AuthPasswordField, AuthSubmit, authButtonClass } from "@/components/auth/auth-ui";
import { ADMIN_CODE_LENGTH } from "@/lib/auth/reset-constants";

type Step = "email" | "code" | "password" | "done";

const back =
  "-ml-3 -mt-1 inline-flex w-fit cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-xs font-semibold text-burnt hover:text-burnt-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burnt/40";

/** forgot password for an administrator: email, the code we send, then a new password */
export function AdminResetFlow({ onBack }: { onBack: () => void }) {
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(event: FormEvent, work: () => Promise<{ ok: true } | { ok: false; error: string }>, next: Step) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await work();
      if (result.ok) setStep(next);
      else setError(result.error);
    } catch {
      setError("The request did not finish. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  if (step === "done") {
    return (
      <AdminAuthShell>
        <AuthCard title="Password changed" description="Sign in with your new password." className="max-w-[480px] p-6 sm:p-8">
          <button type="button" onClick={onBack} className={authButtonClass}>
            Back to sign in
          </button>
        </AuthCard>
      </AdminAuthShell>
    );
  }

  return (
    <AdminAuthShell eyebrow="Administration">
      <AuthCard
        eyebrow="Fides admin"
        title="Reset your password"
        description={
          step === "email"
            ? "Enter your administrator email and we will send you a code."
            : step === "code"
              ? "If an administrator account uses that email, a code is on its way. Enter it below."
              : "Choose a new password."
        }
        className="gap-[18px]"
      >
        <button type="button" onClick={onBack} className={back}>
          <Icon name="arrow-left" weight="medium" className="size-4" /> Back to login
        </button>
        {error ? <AuthBanner title="That did not work">{error}</AuthBanner> : null}

        {step === "email" ? (
          <form onSubmit={(event) => void run(event, () => adminSendResetCodeAction(email), "code")} className="flex flex-col gap-4">
            <AuthField id="reset-email" name="email" type="email" label="Email address" placeholder="admin@fides.app" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} disabled={busy} />
            <AuthSubmit loading={busy} loadingLabel="Sending…">
              Send code
            </AuthSubmit>
          </form>
        ) : null}

        {step === "code" ? (
          <form
            onSubmit={(event) =>
              void run(
                event,
                async () => {
                  const result = await verifyResetCodeAction(email, code);
                  if (!result.ok) return result;
                  setToken(result.token);
                  return { ok: true };
                },
                "password"
              )
            }
            className="flex flex-col gap-4"
          >
            <AuthField id="reset-code" name="code" label="Code from your email" placeholder={"A".repeat(ADMIN_CODE_LENGTH)} autoComplete="one-time-code" autoCapitalize="characters" maxLength={ADMIN_CODE_LENGTH + 2} required value={code} onChange={(event) => setCode(event.target.value)} disabled={busy} />
            <AuthSubmit loading={busy} loadingLabel="Checking…">
              Continue
            </AuthSubmit>
            <button type="button" onClick={() => setStep("email")} className="w-fit rounded text-xs text-burnt hover:text-burnt-dark hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burnt/40">
              Send a new code
            </button>
          </form>
        ) : null}

        {step === "password" ? (
          <form onSubmit={(event) => void run(event, () => adminResetPasswordAction(email, token, password, confirm), "done")} className="flex flex-col gap-4">
            <AuthPasswordField id="reset-password" name="password" label="New password" autoComplete="new-password" placeholder="Choose a new password" required value={password} onChange={(event) => setPassword(event.target.value)} disabled={busy} />
            <AuthPasswordField id="reset-confirm" name="confirm" label="Confirm new password" autoComplete="new-password" placeholder="Enter it again" required value={confirm} onChange={(event) => setConfirm(event.target.value)} disabled={busy} />
            <p className="text-xs leading-[18px] text-muted">Use 8 or more characters with an uppercase letter, a number and a special character.</p>
            <AuthSubmit loading={busy} loadingLabel="Saving…">
              Change password
            </AuthSubmit>
          </form>
        ) : null}
        <AuthFootnote>Authorized administrators only.</AuthFootnote>
      </AuthCard>
    </AdminAuthShell>
  );
}
