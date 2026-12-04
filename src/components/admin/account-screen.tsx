"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { changePasswordAction, confirmMfaAction, disableMfaAction, newRecoveryCodesAction, startMfaAction, updateProfileAction } from "@/app/actions/admin-account";
import { Button } from "@/components/ui/button";
import type { TotpSetup } from "@/features/admin-account/queries";
import type { ActionResult, FieldErrors } from "@/lib/result";
import { cn } from "@/lib/utils";
import { TextField } from "./fields";
import { Icon } from "./icon";
import { PageContent, PageHeading, Surface } from "./primitives";

type Note = { tone: "ok" | "error"; text: string } | null;

function Feedback({ note }: { note: Note }) {
  if (!note) return null;
  return (
    <p role={note.tone === "ok" ? "status" : "alert"} className={cn("rounded-lg p-3 text-sm", note.tone === "ok" ? "bg-wash text-success" : "bg-danger-bg text-danger-dark")}>
      {note.text}
    </p>
  );
}

/** runs one form's action and reports what happened. a thrown request never leaves the form silent */
function useSubmit<T>(run: () => Promise<ActionResult<T>>, onDone?: (value: T) => void) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNote(null);
    setFieldErrors({});
    try {
      const result = await run();
      if (result.ok) {
        setNote({ tone: "ok", text: result.message ?? "Saved." });
        onDone?.(result.value);
      } else {
        setFieldErrors(result.fieldErrors ?? {});
        setNote({ tone: "error", text: result.error });
      }
    } catch {
      setNote({ tone: "error", text: "The request did not finish. Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  }

  return { busy, note, fieldErrors, submit };
}

function ProfileForm({ name, email }: { name: string; email: string }) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(name);
  const { busy, note, fieldErrors, submit } = useSubmit(() => updateProfileAction({ displayName }), () => router.refresh());

  return (
    <Surface>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <div className="flex items-center gap-2.5">
          <Icon name="user" className="size-[18px] text-glyph" />
          <h2 className="text-base font-semibold leading-[23px] text-body">Profile</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Name" required value={displayName} onChange={setDisplayName} error={fieldErrors.displayName} autoComplete="name" maxLength={80} />
          <TextField label="Email" value={email} onChange={() => undefined} readOnly autoComplete="username" />
        </div>
        <p className="text-xs leading-[18px] text-muted">Your name appears in the activity log next to each decision you make. Your email is your sign-in and can only be changed by another administrator.</p>
        <Feedback note={note} />
        <div className="flex sm:justify-end">
          <Button type="submit" variant="brand" size="form" disabled={busy || displayName.trim() === name} className="max-sm:w-full">
            {busy ? "Saving…" : "Save name"}
          </Button>
        </div>
      </form>
    </Surface>
  );
}

function PasswordForm() {
  const [currentPassword, setCurrent] = useState("");
  const [newPassword, setNew] = useState("");
  const [confirmPassword, setConfirm] = useState("");
  const { busy, note, fieldErrors, submit } = useSubmit(
    () => changePasswordAction({ currentPassword, newPassword, confirmPassword }),
    () => {
      setCurrent("");
      setNew("");
      setConfirm("");
    }
  );

  return (
    <Surface>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <div className="flex items-center gap-2.5">
          <Icon name="lock" className="size-[18px] text-glyph" />
          <h2 className="text-base font-semibold leading-[23px] text-body">Change password</h2>
        </div>
        <TextField label="Current password" required type="password" value={currentPassword} onChange={setCurrent} error={fieldErrors.currentPassword} autoComplete="current-password" maxLength={200} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="New password" required type="password" value={newPassword} onChange={setNew} error={fieldErrors.newPassword} autoComplete="new-password" maxLength={200} />
          <TextField label="Confirm new password" required type="password" value={confirmPassword} onChange={setConfirm} error={fieldErrors.confirmPassword} autoComplete="new-password" maxLength={200} />
        </div>
        <p className="text-xs leading-[18px] text-muted">Use 8 or more characters with an uppercase letter, a number and a special character. Changing it signs you out on your other devices.</p>
        <Feedback note={note} />
        <div className="flex sm:justify-end">
          <Button type="submit" variant="brand" size="form" disabled={busy || !currentPassword || !newPassword || !confirmPassword} className="max-sm:w-full">
            {busy ? "Changing…" : "Change password"}
          </Button>
        </div>
      </form>
    </Surface>
  );
}

/** the recovery codes, shown once. they are not stored in a readable form */
function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(codes.join("\n"));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm leading-6">
        Save these recovery codes somewhere safe, such as a password manager. Each works once, and you will not see them again. If you lose your phone, a recovery code signs you in and turns two-step verification off so you can set it up again.
      </p>
      <ul className="grid grid-cols-2 gap-2 rounded-lg bg-mist p-3 font-mono text-sm font-semibold sm:grid-cols-5">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="secondary" size="form" onClick={() => void copy()}>
          {copied ? "Copied" : "Copy codes"}
        </Button>
        <Button type="button" variant="brand" size="form" onClick={onDone}>
          I saved them
        </Button>
      </div>
    </div>
  );
}

function SecondStepForm({ enabled, recoveryLeft }: { enabled: boolean; recoveryLeft: number }) {
  const router = useRouter();
  const [setup, setSetup] = useState<TotpSetup | null>(null);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [turningOff, setTurningOff] = useState(false);
  const [starting, setStarting] = useState(false);
  const [startNote, setStartNote] = useState<Note>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [renewing, setRenewing] = useState(false);
  const done = () => {
    setSetup(null);
    setCode("");
    setPassword("");
    setTurningOff(false);
    setRenewing(false);
    router.refresh();
  };
  const confirm = useSubmit(() => confirmMfaAction({ factorId: setup?.factorId ?? "", code }), (value) => {
    setCodes(value.recoveryCodes);
    done();
  });
  const disable = useSubmit(() => disableMfaAction({ currentPassword: password }), done);
  const renew = useSubmit(() => newRecoveryCodesAction({ currentPassword: password }), (value) => {
    setCodes(value.recoveryCodes);
    done();
  });

  async function begin() {
    setStarting(true);
    setStartNote(null);
    try {
      const result = await startMfaAction();
      if (result.ok) setSetup(result.value);
      else setStartNote({ tone: "error", text: result.error });
    } catch {
      setStartNote({ tone: "error", text: "The request did not finish. Check your connection and try again." });
    } finally {
      setStarting(false);
    }
  }

  return (
    <Surface>
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Icon name="shield-check" className="size-[18px] text-glyph" />
            <h2 className="text-base font-semibold leading-[23px] text-body">Two-step verification</h2>
          </div>
          <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold leading-4", enabled ? "bg-wash text-success" : "bg-mist text-ink")}>{enabled ? "On" : "Off"}</span>
        </div>
        <p className="text-xs leading-[18px] text-muted">
          {enabled
            ? "Each time you sign in you also enter a 6-digit code from your authenticator app."
            : "Add a code from an authenticator app (Google Authenticator, Authy, 1Password) to your sign-in, so a stolen password is not enough."}
        </p>

        {codes ? (
          <RecoveryCodes codes={codes} onDone={() => setCodes(null)} />
        ) : setup ? (
          <form onSubmit={confirm.submit} noValidate className="flex flex-col gap-4">
            <p className="text-sm leading-6">Scan this code with your authenticator app, or enter the key by hand. Then type the 6 digits the app shows.</p>
            <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
              <Image src={setup.qrCode} alt="QR code for your authenticator app" width={160} height={160} unoptimized className="size-40 shrink-0 rounded-lg border border-hairline bg-white p-2" />
              <div className="min-w-0">
                <p className="text-xs text-muted">Setup key</p>
                <p className="break-all font-mono text-sm font-semibold">{setup.secret}</p>
                <a href={setup.uri} className="mt-2 inline-block text-sm font-semibold text-burnt hover:text-burnt-dark hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burnt/40 md:hidden">
                  Open in your authenticator app
                </a>
              </div>
            </div>
            <TextField label="6-digit code" required value={code} onChange={setCode} error={confirm.fieldErrors.code} inputMode="numeric" autoComplete="one-time-code" maxLength={6} />
            <Feedback note={confirm.note} />
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="secondary" size="form" onClick={() => setSetup(null)} disabled={confirm.busy}>
                Cancel
              </Button>
              <Button type="submit" variant="brand" size="form" disabled={confirm.busy || code.trim().length !== 6}>
                {confirm.busy ? "Checking…" : "Turn on"}
              </Button>
            </div>
          </form>
        ) : renewing ? (
          <form onSubmit={renew.submit} noValidate className="flex flex-col gap-4">
            <p className="text-sm leading-6">New codes replace the ones you have now, which stop working.</p>
            <TextField label="Current password" required type="password" value={password} onChange={setPassword} error={renew.fieldErrors.currentPassword} autoComplete="current-password" maxLength={200} />
            <Feedback note={renew.note} />
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="secondary" size="form" onClick={() => setRenewing(false)} disabled={renew.busy}>
                Cancel
              </Button>
              <Button type="submit" variant="brand" size="form" disabled={renew.busy || !password}>
                {renew.busy ? "Making codes…" : "Make new codes"}
              </Button>
            </div>
          </form>
        ) : turningOff ? (
          <form onSubmit={disable.submit} noValidate className="flex flex-col gap-4">
            <TextField label="Current password" required type="password" value={password} onChange={setPassword} error={disable.fieldErrors.currentPassword} autoComplete="current-password" maxLength={200} />
            <Feedback note={disable.note} />
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="secondary" size="form" onClick={() => setTurningOff(false)} disabled={disable.busy}>
                Cancel
              </Button>
              <Button type="submit" variant="danger" size="form" disabled={disable.busy || !password}>
                {disable.busy ? "Turning off…" : "Turn off"}
              </Button>
            </div>
          </form>
        ) : (
          <>
            <Feedback note={startNote ?? (enabled ? confirm.note : disable.note)} />
            {enabled ? (
              <p className="text-xs leading-[18px] text-muted">
                Recovery codes: {recoveryLeft} left.{recoveryLeft <= 2 ? " Make new ones soon." : ""}
              </p>
            ) : null}
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              {enabled ? (
                <>
                  <Button variant="secondary" size="form" onClick={() => setRenewing(true)} className="max-sm:w-full">
                    New recovery codes
                  </Button>
                  <Button variant="secondary" size="form" onClick={() => setTurningOff(true)} className="max-sm:w-full">
                    Turn off
                  </Button>
                </>
              ) : (
                <Button variant="brand" size="form" onClick={() => void begin()} disabled={starting} className="max-sm:w-full">
                  {starting ? "Starting…" : "Set up"}
                </Button>
              )}
            </div>
          </>
        )}
      </div>
    </Surface>
  );
}

export function AccountScreen({ name, email, secondStep, recoveryLeft, recovered }: { name: string; email: string; secondStep: boolean; recoveryLeft: number; recovered: boolean }) {
  return (
    <PageContent>
      <PageHeading eyebrow="ADMINISTRATION" title="Your account" description="Update your name and keep your sign-in secure." />
      <div className="grid max-w-3xl gap-5">
        {recovered ? (
          <p role="status" className="rounded-lg bg-warn-bg p-3 text-sm leading-6 text-warn-fg">
            You signed in with a recovery code, and it cannot be used again. {recoveryLeft === 0 ? "You have none left, so make new ones below." : `${recoveryLeft} ${recoveryLeft === 1 ? "code is" : "codes are"} left.`} Two-step verification is still on.
          </p>
        ) : null}
        <ProfileForm name={name} email={email} />
        <PasswordForm />
        <SecondStepForm enabled={secondStep} recoveryLeft={recoveryLeft} />
      </div>
    </PageContent>
  );
}
