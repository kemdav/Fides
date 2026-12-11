"use client";

import { useState, type ReactElement } from "react";
import { accessStaffWorkspaceAction } from "@/app/actions/staff-invitations";
import { Icon } from "@/components/admin/icon";
import { AuthCard, AuthPasswordField, AuthSubmit } from "@/components/auth/auth-ui";
import { PasswordRequirements } from "@/components/auth/password-requirements";
import { MascotLoadingDialog } from "@/components/ui/mascot-loading-dialog";
import { staffPasswordSchema } from "@/lib/merchant/staff-password";
import { unstable_rethrow } from "next/navigation";
import { CONNECTION_LOST } from "@/lib/connection";

export function StaffAccessForm({ token, invitedEmail, staffName, roleLabel, expiration, businessLogoUrl }: {
  token: string;
  invitedEmail: string;
  staffName: string;
  roleLabel: string;
  expiration: string;
  businessLogoUrl: string | null;
}): ReactElement {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const passwordsDoNotMatch = confirmation.length > 0 && password !== confirmation;
  const feedback = passwordsDoNotMatch ? "Passwords don’t match. Please try again." : error;

  async function submit(form: FormData): Promise<void> {
    if (busy) return;
    const result = staffPasswordSchema.safeParse(password);
    if (!result.success) {
      setError(result.error.issues[0]?.message ?? "Check your password requirements.");
      return;
    }
    if (password !== confirmation) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await accessStaffWorkspaceAction(form);
      if (result?.error) setError(result.error);
    } catch (error) {
      // success redirects to the workspace, which arrives here as an error to pass on
      unstable_rethrow(error);
      setError(CONNECTION_LOST);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard plain className="max-w-md gap-3" headerClassName="items-center gap-2 text-center"
      title="Create your staff account" description="Choose a password to join your workspace.">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-4 rounded-xl border border-line bg-mist p-4 text-sm sm:p-5">
        <div className="min-w-0">
          <dt className="text-xs text-muted">Name</dt>
          <dd className="break-words font-semibold text-ink">{staffName}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Staff role</dt>
          <dd className="font-semibold text-ink">{roleLabel}</dd>
        </div>
        <div className="col-span-2 min-w-0">
          <dt className="text-xs text-muted">Email address</dt>
          <dd className="break-words font-semibold text-ink">{invitedEmail}</dd>
        </div>
        <div className="col-span-2">
          <dt className="text-xs text-muted">Invitation expires</dt>
          <dd className="font-semibold text-ink">{expiration}</dd>
        </div>
      </dl>

      <form action={submit} className="flex flex-col gap-3" aria-busy={busy}>
        <input type="hidden" name="invite" value={token} />
        <input type="hidden" name="intent" value="create" />
        <div className="flex flex-col gap-2">
          <AuthPasswordField id="staff-password" name="password" label="Create password"
            autoComplete="new-password" placeholder="Enter your password" value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setError("");
            }}
            aria-describedby={password ? "staff-password-help" : undefined}
            minLength={8} required disabled={busy} />
          <PasswordRequirements id="staff-password-help" password={password} />
        </div>
        <AuthPasswordField id="staff-password-confirmation" name="confirmPassword" label="Confirm password"
          autoComplete="new-password" placeholder="Enter your password again" value={confirmation}
          onChange={(event) => {
            setConfirmation(event.target.value);
            setError("");
          }}
          aria-invalid={passwordsDoNotMatch}
          aria-describedby={feedback ? "staff-password-feedback" : undefined}
          minLength={8} required disabled={busy} />
        {feedback && (
          <div
            id="staff-password-feedback"
            role="alert"
            aria-live="polite"
            className="flex items-center gap-2 rounded-lg border border-danger/20 bg-danger-bg p-3 text-sm leading-5 text-danger-text"
          >
            <Icon name="alert" className="size-4 shrink-0" />
            <span className="font-medium">{feedback}</span>
          </div>
        )}
        <AuthSubmit disabled={busy}>Create account and accept</AuthSubmit>
      </form>
      {busy && <MascotLoadingDialog label="Creating your staff account…" businessLogoUrl={businessLogoUrl} />}
    </AuthCard>
  );
}
