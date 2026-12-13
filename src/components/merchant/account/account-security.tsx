"use client";

import { useRef, useState, useTransition, type JSX } from "react";
import { useRouter } from "next/navigation";
import { confirmAuthenticatorAction, disableAuthenticatorAction, newRecoveryCodesAction, startAuthenticatorAction } from "@/app/actions/merchant-account";
import { StatusPill, Surface } from "@/components/admin/primitives";
import { Button } from "@/components/ui/button";
import { MascotLoadingDialog } from "@/components/ui/mascot-loading-dialog";
import { useAccountPreviewDialog } from "./account-preview-dialog";
import type { AuthenticatorSetup } from "@/features/merchant-account/service";
import { AuthenticatorSetupDialog, DisableAuthenticatorDialog, RenewRecoveryCodesDialog } from "./authenticator-dialogs";
import { ChangePasswordDialog } from "./change-password-dialog";

export function AccountSecurity({ slug, authenticatorEnabled, recoveryCodesLeft, onNotify }: {
  slug: string;
  authenticatorEnabled: boolean | null;
  recoveryCodesLeft: number | null;
  onNotify: (title: string, description?: string) => void;
}): JSX.Element {
  const trigger = useRef<HTMLButtonElement>(null);
  const { dialog, open, close } = useAccountPreviewDialog<"password" | "disable-authenticator" | "recovery-codes">(trigger);
  const router = useRouter();
  const [setup, setSetup] = useState<AuthenticatorSetup | null>(null);
  const [setupError, setSetupError] = useState("");
  const [starting, startTransition] = useTransition();

  function startSetup(): void {
    setSetupError("");
    startTransition(async () => {
      try {
        const result = await startAuthenticatorAction(slug);
        if (result.ok) setSetup(result.value);
        else setSetupError(result.error);
      } catch {
        setSetupError("Could not start the setup. Try again.");
      }
    });
  }

  return (
    <Surface className="w-full min-w-0 border border-hairline">
      <h2 className="text-xl font-semibold">Password &amp; Security</h2>
      <ul className="mt-5 divide-y divide-hairline border-t border-hairline">
        <li className="flex flex-wrap items-center justify-between gap-3 py-4">
          <h3 className="text-sm font-semibold">Password</h3>
          <Button ref={trigger} variant="brand-outline" size="xs" aria-haspopup="dialog" onClick={() => open("password")}>
            Change Password
          </Button>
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
                <Button variant="brand-outline" size="xs" disabled={starting} onClick={startSetup}>
                  Set up
                </Button>
              )}
              {authenticatorEnabled && (
                <Button variant="brand-outline" size="xs" aria-haspopup="dialog" onClick={(event) => open("disable-authenticator", event.currentTarget)}>
                  Turn off
                </Button>
              )}
            </div>
          </div>
          {authenticatorEnabled && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted">
                {recoveryCodesLeft === null ? "Recovery codes" : `${recoveryCodesLeft} of 10 recovery codes left`}
              </p>
              <Button variant="brand-outline" size="xs" aria-haspopup="dialog" onClick={(event) => open("recovery-codes", event.currentTarget)}>
                Get new codes
              </Button>
            </div>
          )}
          {starting && <MascotLoadingDialog label="Preparing your authenticator setup…" />}
          {setupError && <p role="alert" className="mt-2 text-sm text-danger-dark">{setupError}</p>}
        </li>
      </ul>
      {setup && <AuthenticatorSetupDialog setup={setup} onConfirm={(input) => confirmAuthenticatorAction(slug, input)} onClose={() => {
        setSetup(null);
        router.refresh();
      }} />}
      {dialog === "recovery-codes" && <RenewRecoveryCodesDialog onRenew={(currentPassword) => newRecoveryCodesAction(slug, { currentPassword })} onClose={() => {
        close();
        router.refresh();
      }} />}
      {dialog === "disable-authenticator" && <DisableAuthenticatorDialog onDisable={(currentPassword) => disableAuthenticatorAction(slug, { currentPassword })} onClose={close} onDisabled={() => {
        close();
        onNotify("Authenticator App Turned Off", "Your account now relies on your password alone.");
      }} />}
      {dialog === "password" && <ChangePasswordDialog slug={slug} onClose={close} />}
    </Surface>
  );
}
