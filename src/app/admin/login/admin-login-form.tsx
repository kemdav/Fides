"use client";

import { useActionState, useState } from "react";
import { adminLogin, adminLogout, adminVerifyCode, type AdminLoginState } from "@/app/actions/admin-auth";
import { AdminAuthShell } from "@/components/auth/admin-auth-shell";
import { AuthBanner, AuthCard, AuthField, AuthFootnote, AuthPasswordField, AuthSubmit, authButtonClass } from "@/components/auth/auth-ui";
import { cn } from "@/lib/utils";
import { AdminResetFlow } from "./admin-reset-flow";

const initialState: AdminLoginState = { status: "idle", email: "" };

type View = "login" | "forgot";

const codeProblems: Partial<Record<AdminLoginState["status"], { title: string; text: string }>> = {
  "mfa-invalid": { title: "That code is not right", text: "Check the 6 digits in your authenticator app, or the recovery code, and try again. The app code changes every 30 seconds." },
  "mfa-expired": { title: "Your sign-in timed out", text: "Go back and sign in again." },
};

/** the second step for an account with two-step verification */
function CodeStep({ email }: { email: string }) {
  const [state, action, pending] = useActionState(adminVerifyCode, { status: "mfa", email } satisfies AdminLoginState);
  const problem = codeProblems[state.status];
  const locked = state.status === "rate-limited";
  return (
    <AdminAuthShell>
      <AuthCard eyebrow="Fides admin" title="Enter your code" description="Open your authenticator app and enter the 6-digit code for Fides.">
        <form action={action} noValidate aria-busy={pending} className="flex flex-col gap-4">
          {problem ? <AuthBanner title={problem.title}>{problem.text}</AuthBanner> : null}
          {locked ? <AuthBanner tone="warning" title="Too many attempts">Please wait a few minutes before trying again.</AuthBanner> : null}
          <AuthField id="code" name="code" label="Authentication code" placeholder="123456" autoComplete="one-time-code" maxLength={24} autoFocus required disabled={pending || locked} />
          <p className="-mt-2 text-xs leading-[18px] text-muted">Lost your phone? Enter one of your recovery codes instead. Each one works once.</p>
          <AuthSubmit loading={pending} loadingLabel="Checking…" disabled={locked}>Verify</AuthSubmit>
        </form>
        <form action={adminLogout}>
          <button type="submit" className="w-fit cursor-pointer rounded text-xs text-burnt hover:text-burnt-dark hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burnt/40">Use a different account</button>
        </form>
      </AuthCard>
    </AdminAuthShell>
  );
}

export function AdminLoginForm() {
  const [state, action, pending] = useActionState(adminLogin, initialState);
  const [view, setView] = useState<View>("login");

  if (state.status === "mfa") return <CodeStep email={state.email} />;
  if (view === "forgot") return <AdminResetFlow onBack={() => setView("login")} />;

  const locked = state.status === "rate-limited";
  const invalid = state.status === "invalid";
  const notAdmin = state.status === "not-admin";
  const fieldErrors = state.status === "field-error" ? state.fieldErrors : undefined;

  return (
    <AdminAuthShell>
      <AuthCard eyebrow="Fides admin" title="Welcome back, admin!" description="Access the Fides administration portal.">
        <form action={action} noValidate aria-busy={pending} className="flex flex-col gap-4">
          {invalid ? <AuthBanner title="Email or password is incorrect">Check your details and try again, or reset your password.</AuthBanner> : null}
          {notAdmin ? (
            <AuthBanner title="This account is not an administrator">
              The Fides admin portal is for platform administrators only. To manage your business, sign in from your business’s own sign-in page.
            </AuthBanner>
          ) : null}
          {locked ? <AuthBanner tone="warning" title="Too many sign-in attempts">Please wait before trying again. Your account is temporarily rate-limited.</AuthBanner> : null}

          <AuthField id="email" name="email" type="email" label="Email address" placeholder="admin@fides.app" autoComplete="username" required defaultValue={state.email} disabled={pending || locked} error={fieldErrors?.email} />
          <AuthPasswordField id="password" name="password" autoComplete="current-password" placeholder="Enter your password" required disabled={pending || locked} error={fieldErrors?.password} />

          <button type="button" onClick={() => setView("forgot")} className="-mt-1 w-fit cursor-pointer rounded text-xs text-burnt hover:text-burnt-dark hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burnt/40">
            Forgot password?
          </button>

          {locked ? (
            <button type="button" disabled className={cn(authButtonClass, "bg-body disabled:opacity-45")}>
              Try again later
            </button>
          ) : (
            <AuthSubmit loading={pending}>{invalid || notAdmin ? "Try again" : "Sign in"}</AuthSubmit>
          )}
        </form>
        <AuthFootnote>Authorized administrators only.</AuthFootnote>
      </AuthCard>
    </AdminAuthShell>
  );
}
