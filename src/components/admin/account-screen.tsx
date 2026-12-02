"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { changePasswordAction, updateProfileAction } from "@/app/actions/admin-account";
import { Button } from "@/components/ui/button";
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
function useSubmit(run: () => Promise<ActionResult<null>>, onDone?: () => void) {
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
        onDone?.();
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

export function AccountScreen({ name, email }: { name: string; email: string }) {
  return (
    <PageContent>
      <PageHeading eyebrow="ADMINISTRATION" title="Your account" description="Update your name and keep your sign-in secure." />
      <div className="grid max-w-3xl gap-5">
        <ProfileForm name={name} email={email} />
        <PasswordForm />
      </div>
    </PageContent>
  );
}
