"use client";

import { useRef, useState, useTransition, type JSX } from "react";
import { signOutAccountDevicesAction } from "@/app/actions/merchant-account";
import { Icon } from "@/components/admin/icon";
import { StatusPill, Surface } from "@/components/admin/primitives";
import { Button } from "@/components/ui/button";
import { MascotLoadingDialog } from "@/components/ui/mascot-loading-dialog";
import { WarningDialogIcon } from "@/components/ui/warning-dialog-icon";
import { AccountPreviewDialog, useAccountPreviewDialog } from "./account-preview-dialog";

export function AccountSessions({ slug, onNotify }: { slug: string; onNotify: (title: string, description?: string) => void }): JSX.Element {
  const heading = useRef<HTMLHeadingElement>(null);
  const { dialog, open, close } = useAccountPreviewDialog<"sign-out">(heading);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  function signOutOthers(): void {
    setError("");
    startTransition(async () => {
      try {
        const result = await signOutAccountDevicesAction(slug);
        if (!result.ok) {
          setError(result.error);
          return;
        }
        close();
        onNotify("Devices Signed Out", "Other devices will need to sign in again.");
      } catch {
        setError("Could not sign out other devices. Try again.");
      }
    });
  }

  return (
    <Surface className="h-fit w-full min-w-0 self-start border border-hairline">
      <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold">Active Sessions</h2>
      <div className="mt-5 flex flex-wrap items-center gap-3 border-y border-hairline py-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-burnt/10 text-burnt-dark">
          <Icon name="monitor" className="size-5" />
        </span>
        <span className="text-sm font-semibold">This device</span>
        <StatusPill tone="success">Current session</StatusPill>
      </div>
      <div className="mt-4">
        <Button variant="brand-outline" size="xs" aria-haspopup="dialog" onClick={(event) => {
          setError("");
          open("sign-out", event.currentTarget);
        }}>
          Sign out other devices
        </Button>
      </div>
      {dialog === "sign-out" && (
        <AccountPreviewDialog title="Sign Out Other Devices?" onClose={() => { if (!pending) close(); }} actions={
          <>
            <Button variant="secondary" disabled={pending} onClick={close}>Cancel</Button>
            <Button variant="danger" disabled={pending} onClick={signOutOthers}>
              Sign out other devices
            </Button>
          </>
        }>
          <WarningDialogIcon className="mx-auto mb-4 size-12" />
          <p className="text-sm text-muted">Other devices will need to sign in again when their access tokens expire. This device stays signed in.</p>
          {pending && <MascotLoadingDialog label="Signing out other devices…" />}
          {error && <p role="alert" className="text-sm text-danger-dark">{error}</p>}
        </AccountPreviewDialog>
      )}
    </Surface>
  );
}
