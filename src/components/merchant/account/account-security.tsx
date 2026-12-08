"use client";

import { useRef, type JSX } from "react";
import { StatusPill, Surface } from "@/components/admin/primitives";
import { Button } from "@/components/ui/button";
import { useAccountPreviewDialog } from "./account-preview-dialog";
import { ChangePasswordDialog } from "./change-password-dialog";

export function AccountSecurity({ slug, authenticatorEnabled, onNotify }: {
  slug: string;
  authenticatorEnabled: boolean | null;
  onNotify: (message: string) => void;
}): JSX.Element {
  const trigger = useRef<HTMLButtonElement>(null);
  const { dialog, open, close } = useAccountPreviewDialog<"password">(trigger);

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
        <li className="flex flex-wrap items-center justify-between gap-3 pt-4">
          <h3 className="text-sm font-semibold">Authenticator App</h3>
          <StatusPill tone={authenticatorEnabled ? "success" : "neutral"}>
            {authenticatorEnabled === null ? "Status unavailable" : authenticatorEnabled ? "Enrolled" : "Not enrolled"}
          </StatusPill>
        </li>
      </ul>
      {dialog === "password" && <ChangePasswordDialog slug={slug} onClose={close} onConfirm={() => {
        close();
        onNotify("Password updated");
      }} />}
    </Surface>
  );
}
