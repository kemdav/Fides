"use client";

import { useRef, useState, useTransition, type JSX } from "react";
import { Icon } from "@/components/admin/icon";
import { StatusPill, Surface } from "@/components/admin/primitives";
import { AccountPreviewDialog, useAccountPreviewDialog } from "@/components/merchant/account/account-preview-dialog";
import { Button } from "@/components/ui/button";
import { MascotLoadingDialog } from "@/components/ui/mascot-loading-dialog";
import { WarningDialogIcon } from "@/components/ui/warning-dialog-icon";
import type { SessionView } from "@/features/account-sessions";
import { MANILA_TIMEZONE } from "@/lib/date-utils";
import type { ActionResult } from "@/lib/result";

type SessionDialog = { kind: "device"; session: SessionView } | { kind: "others" };

// fixed locale and zone so the server and the browser print the same text
const lastActiveFormat = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: MANILA_TIMEZONE });

function formatLastActive(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unknown" : lastActiveFormat.format(date);
}

export function ActiveSessionsCard({ slug, sessions, signOutDeviceAction, signOutOtherDevicesAction, onNotify }: {
  slug: string;
  sessions: readonly SessionView[] | null;
  signOutDeviceAction: (slug: string, input: { sessionId: string }) => Promise<ActionResult<null>>;
  signOutOtherDevicesAction: (slug: string) => Promise<ActionResult<null>>;
  onNotify: (title: string, description?: string) => void;
}): JSX.Element {
  const heading = useRef<HTMLHeadingElement>(null);
  const { dialog, open, close } = useAccountPreviewDialog<SessionDialog>(heading);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  // hides a signed-out device right away, before the refreshed list arrives
  const [removed, setRemoved] = useState<ReadonlySet<string>>(new Set());

  const visible = sessions?.filter(({ id }) => !removed.has(id)) ?? [];
  const current = visible.find(({ current: isCurrent }) => isCurrent);
  const others = visible.filter(({ current: isCurrent }) => !isCurrent);

  function run(work: () => Promise<ActionResult<null>>, onDone: () => void, failure: string): void {
    setError("");
    startTransition(async () => {
      try {
        const result = await work();
        if (!result.ok) {
          setError(result.error);
          return;
        }
        onDone();
      } catch {
        setError(failure);
      }
    });
  }

  function signOutDevice(session: SessionView): void {
    run(() => signOutDeviceAction(slug, { sessionId: session.id }), () => {
      setRemoved((currentIds) => new Set(currentIds).add(session.id));
      close();
      onNotify("Device Signed Out", `${session.device} has been signed out.`);
    }, "Could not sign out that device. Try again.");
  }

  function signOutOthers(): void {
    run(() => signOutOtherDevicesAction(slug), () => {
      setRemoved((currentIds) => new Set([...currentIds, ...others.map(({ id }) => id)]));
      close();
      onNotify("Devices Signed Out", "Other devices will need to sign in again.");
    }, "Could not sign out other devices. Try again.");
  }

  return (
    <Surface className="h-fit w-full min-w-0 self-start border border-hairline">
      <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold">Active Sessions</h2>
      <p className="mt-2 text-sm leading-6 text-muted">Devices signed in to your Fides account.</p>

      {sessions === null ? (
        <p role="status" className="mt-5 border-t border-hairline pt-5 text-sm text-muted">Your sessions are unavailable right now. Refresh to try again.</p>
      ) : (
        <ul className="mt-5 divide-y divide-hairline border-y border-hairline">
          {current ? <SessionRow session={current} /> : (
            <li className="py-3 text-sm text-muted">This device&apos;s session could not be identified.</li>
          )}
          {others.map((session) => (
            <SessionRow key={session.id} session={session}
              action={<Button variant="secondary" size="xs" aria-haspopup="dialog" aria-label={`Sign out ${session.device}`}
                onClick={(event) => {
                  setError("");
                  open({ kind: "device", session }, event.currentTarget);
                }}>Sign out</Button>} />
          ))}
        </ul>
      )}

      {sessions !== null && others.length === 0 && (
        <p className="mt-4 text-sm text-muted">No other devices are signed in.</p>
      )}
      {others.length > 0 && (
        <div className="mt-4">
          <Button variant="brand-outline" size="xs" aria-haspopup="dialog" onClick={(event) => {
            setError("");
            open({ kind: "others" }, event.currentTarget);
          }}>
            Sign out other devices
          </Button>
        </div>
      )}

      {dialog && (
        <AccountPreviewDialog
          title={dialog.kind === "others" ? "Sign Out Other Devices?" : "Sign Out Device?"}
          onClose={() => { if (!pending) close(); }}
          actions={
            <>
              <Button variant="secondary" disabled={pending} onClick={close}>Cancel</Button>
              <Button variant="danger" disabled={pending}
                onClick={() => (dialog.kind === "others" ? signOutOthers() : signOutDevice(dialog.session))}>
                {dialog.kind === "others" ? "Sign out other devices" : "Sign out"}
              </Button>
            </>
          }>
          <WarningDialogIcon className="mx-auto mb-4 size-12" />
          <p className="text-sm text-muted">
            {dialog.kind === "others"
              ? "Other devices will need to sign in again when their access tokens expire. This device stays signed in."
              : `${dialog.session.device} will need to sign in again when its access token expires. This device stays signed in.`}
          </p>
          {pending && <MascotLoadingDialog label="Signing out…" />}
          {error && <p role="alert" className="text-sm text-danger-dark">{error}</p>}
        </AccountPreviewDialog>
      )}
    </Surface>
  );
}

function SessionRow({ session, action }: { session: SessionView; action?: JSX.Element }): JSX.Element {
  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-burnt/10 text-burnt-dark">
        <Icon name={session.mobile ? "smartphone" : "monitor"} className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="wrap-anywhere text-sm font-semibold">{session.current ? "This device" : session.device}</p>
        <p className="mt-0.5 wrap-anywhere text-xs text-muted">
          {session.current ? `${session.device} · Active now` : `Last active ${formatLastActive(session.lastActive)}`}
        </p>
      </div>
      {session.current ? <StatusPill tone="success">Current session</StatusPill> : action}
    </li>
  );
}
