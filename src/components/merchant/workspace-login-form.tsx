"use client";

import { useActionState, useRef, useState } from "react";
import type { ReactElement } from "react";
import { workspaceLogin } from "@/app/actions/workspace-login";
import { ForgotPasswordFlow } from "@/components/auth/forgot-password-flow";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { tenantLoginPath } from "@/lib/tenant/login-path";

export function WorkspaceLoginForm({ slug, returnTo, message }: {
  slug: string; returnTo?: string; message?: string;
}): ReactElement {
  const [state, action, pending] = useActionState(workspaceLogin.bind(null, slug, returnTo), { error: null });
  const [resetEmail, setResetEmail] = useState<string | null>(null);
  const emailInput = useRef<HTMLInputElement>(null);

  return (
    <>
      <form action={action} aria-busy={pending} className="space-y-4">
        {message && <p role="status" className="rounded-lg bg-info-bg p-3 text-sm text-info">{message}</p>}
        <div className="space-y-2">
          <label htmlFor="workspace-email" className="block text-sm font-semibold">Email address</label>
          <input ref={emailInput} id="workspace-email" name="email" type="email" autoComplete="username"
            required disabled={pending} className={inputClasses()} />
        </div>
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="workspace-password" className="text-sm font-semibold">Password</label>
            <Button variant="ghost" size="sm" disabled={pending} onClick={() => setResetEmail(emailInput.current?.value ?? "")}>
              Forgot password?
            </Button>
          </div>
          <PasswordInput id="workspace-password" name="password" autoComplete="current-password"
            required disabled={pending} inputClassName={inputClasses()} />
        </div>
        {state.error && <p role="alert" className="rounded-lg bg-danger-bg p-3 text-sm text-danger-dark">{state.error}</p>}
        <Button type="submit" variant="brand" size="form" disabled={pending} className="w-full">
          {pending ? "Signing in…" : "Sign in"}
        </Button>
      </form>
      <ForgotPasswordFlow open={resetEmail !== null} initialEmail={resetEmail ?? ""} signInPath={tenantLoginPath(slug)}
        onClose={() => setResetEmail(null)} />
    </>
  );
}
