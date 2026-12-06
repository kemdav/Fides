import { useRef, useState, type JSX } from "react";
import { Icon, type IconName } from "@/components/admin/icon";
import { WarningDialogIcon } from "@/components/ui/warning-dialog-icon";
import { StatusPill, Surface } from "@/components/admin/primitives";
import { Button } from "@/components/ui/button";
import { AccountPreviewDialog, useAccountPreviewDialog } from "./account-preview-dialog";

type Session = {
  id: string;
  device: string;
  icon: IconName;
  current: boolean;
};

const sampleSessions: readonly Session[] = [
  { id: "windows", device: "Chrome · Windows", icon: "monitor", current: true },
  { id: "iphone", device: "Safari · iPhone", icon: "smartphone", current: false },
];

export function AccountSessions({ onNotify }: { onNotify: (message: string) => void }): JSX.Element {
  const [sessions, setSessions] = useState(sampleSessions);
  const heading = useRef<HTMLHeadingElement>(null);
  const { dialog, open, close } = useAccountPreviewDialog<"sign-out">(heading);
  const hasOtherSessions = sessions.some((session) => !session.current);

  function signOutOthers(): void {
    setSessions((current) => current.filter((session) => session.current));
    close();
    onNotify("Other devices signed out in this preview");
  }

  return (
    <Surface className="h-fit w-full min-w-0 self-start border border-hairline">
      <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold">Active Sessions</h2>
      <ul className="mt-5 divide-y divide-hairline border-y border-hairline">
        {sessions.map(({ id, device, icon, current }) => (
          <li key={id} className="flex items-center gap-3 py-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-burnt/10 text-burnt-dark">
              <Icon name={icon} className="size-5" />
            </span>
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-sm font-semibold">{device}</span>
              {current && <StatusPill tone="success">Current session</StatusPill>}
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-4">
        <Button
          variant="brand-outline"
          size="xs"
          aria-haspopup="dialog"
          disabled={!hasOtherSessions}
          onClick={(event) => open("sign-out", event.currentTarget)}
        >
          Sign out other devices
        </Button>
        {!hasOtherSessions && <p className="mt-2 text-sm text-muted">Only your current session is active.</p>}
      </div>

      {dialog === "sign-out" && (
        <AccountPreviewDialog title="Sign Out Other Devices?" onClose={close} actions={
          <>
            <Button variant="secondary" onClick={close}>Cancel</Button>
            <Button variant="danger" onClick={signOutOthers}>Sign out other devices</Button>
          </>
        }>
          <WarningDialogIcon className="mx-auto mb-4 size-12" />
          <p className="text-sm text-muted">End the other active sessions in this preview.</p>
        </AccountPreviewDialog>
      )}
    </Surface>
  );
}
