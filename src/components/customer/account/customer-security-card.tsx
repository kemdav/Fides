"use client";

import { useRef, useState, useTransition, type JSX } from "react";
import {
  confirmCustomerAuthenticatorAction,
  disableCustomerAuthenticatorAction,
  startCustomerAuthenticatorAction,
} from "@/app/actions/customer-account";
import { StatusPill, Surface } from "@/components/admin/primitives";
import { AuthenticatorSetupDialog, DisableAuthenticatorDialog } from "@/components/merchant/account/authenticator-dialogs";
import { useAccountPreviewDialog } from "@/components/merchant/account/account-preview-dialog";
import { Button } from "@/components/ui/button";
import { MascotLoadingDialog } from "@/components/ui/mascot-loading-dialog";
import type { AuthenticatorSetup } from "@/features/merchant-account/service";

export function CustomerSecurityCard({ slug, email, authenticatorEnabled, onNotify }: {
  slug: string;
  email: string;
  authenticatorEnabled: boolean | null;
  onNotify: (title: string, description?: string) => void;
}): JSX.Element {
  const trigger = useRef<HTMLButtonElement>(null);
  const { dialog, open, close } = useAccountPreviewDialog<"disable-authenticator">(trigger);
  const [setup, setSetup] = useState<AuthenticatorSetup | null>(null);
  const [setupError, setSetupError] = useState("");
  const [starting, startTransition] = useTransition();

  function startSetup(): void {
    setSetupError("");
    startTransition(async () => {
      try {
        const result = await startCustomerAuthenticatorAction(slug);
        if (result.ok) setSetup(result.value);
        else setSetupError(result.error);
      } catch {
        setSetupError("Could not start the setup. Try again.");
      }
    });
  }

  return (
    <Surface className="w-full min-w-0 border border-hairline">
      <h2 className="text-xl font-semibold">Sign-in &amp; Security</h2>
      <ul className="mt-5 divide-y divide-hairline border-t border-hairline">
        <li className="py-4">
          <h3 className="text-sm text-muted">Signed in as</h3>
          <p className="mt-1 wrap-anywhere text-sm font-medium">{email || "Not provided"}</p>
        </li>
        <li className="pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-semibold">Authenticator App</h3>
            <div className="flex flex-wrap items-center gap-3">
              {authenticatorEnabled !== false && (
                <StatusPill tone={authenticatorEnabled ? "success" : "neutral"}>
                  {authenticatorEnabled ? "Enrolled" : "Status unavailable"}
                </StatusPill>
              )}
              {authenticatorEnabled === false && (
                <Button variant="brand-outline" size="xs" disabled={starting} onClick={startSetup}>Set up</Button>
              )}
              {authenticatorEnabled && (
                <Button ref={trigger} variant="brand-outline" size="xs" aria-haspopup="dialog"
                  onClick={(event) => open("disable-authenticator", event.currentTarget)}>
                  Turn off
                </Button>
              )}
            </div>
          </div>
          <p className="mt-2 text-sm leading-6 text-muted">Add a second step with a code from an authenticator app when you sign in.</p>
          {starting && <MascotLoadingDialog label="Preparing your authenticator setup…" />}
          {setupError && <p role="alert" className="mt-2 text-sm text-danger-dark">{setupError}</p>}
        </li>
      </ul>
      {setup && <AuthenticatorSetupDialog setup={setup} onConfirm={(input) => confirmCustomerAuthenticatorAction(slug, input)}
        onClose={() => setSetup(null)} />}
      {dialog === "disable-authenticator" && (
        <DisableAuthenticatorDialog onDisable={(currentPassword) => disableCustomerAuthenticatorAction(slug, { currentPassword })}
          onClose={close} onDisabled={() => {
            close();
            onNotify("Authenticator App Turned Off", "Your account now relies on your password alone.");
          }} />
      )}
    </Surface>
  );
}
