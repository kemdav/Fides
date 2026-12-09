import { useId, useState, useTransition, type FormEvent, type JSX } from "react";
import { changeAccountPasswordAction } from "@/app/actions/merchant-account";
import { PasswordRequirements } from "@/components/auth/password-requirements";
import { SuccessFeedbackModal } from "@/components/merchant/services/confirmation-modals";
import { Button } from "@/components/ui/button";
import { MascotLoadingDialog } from "@/components/ui/mascot-loading-dialog";
import { inputClasses } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { passwordChangeSchema } from "@/features/merchant-account/schema";
import { staffPasswordSchema } from "@/lib/merchant/staff-password";
import { fieldErrorsFrom } from "@/lib/result";
import type { FieldErrors } from "@/lib/result";
import { AccountPreviewDialog } from "./account-preview-dialog";

const passwordFields = [
  { name: "currentPassword", label: "Current password", autoComplete: "current-password" },
  { name: "newPassword", label: "New password", autoComplete: "new-password" },
  { name: "confirmPassword", label: "Confirm new password", autoComplete: "new-password" },
] as const;

export function ChangePasswordDialog({ slug, onClose }: {
  slug: string;
  onClose: () => void;
}): JSX.Element {
  const id = useId();
  const [errors, setErrors] = useState<Partial<FieldErrors>>({});
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const [newPassword, setNewPassword] = useState("");
  const [done, setDone] = useState(false);
  // the checklist guides while typing and disappears once every rule passes
  const showRequirements = newPassword.length > 0 && !staffPasswordSchema.safeParse(newPassword).success;

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const result = passwordChangeSchema.safeParse(Object.fromEntries(new FormData(form)));
    setError("");
    if (!result.success) {
      const fields = fieldErrorsFrom(result.error.issues);
      setErrors(fields);
      const first = passwordFields.find(({ name }) => fields[name]);
      const input = first && form.elements.namedItem(first.name);
      if (input instanceof HTMLInputElement) input.focus();
      return;
    }
    setErrors({});
    startTransition(async () => {
      try {
        const saved = await changeAccountPasswordAction(slug, result.data);
        if (saved.ok) setDone(true);
        else {
          setErrors(saved.fieldErrors ?? {});
          setError(saved.error);
        }
      } catch {
        setError("Could not change your password. Try again.");
      }
    });
  }

  if (done) {
    return (
      <SuccessFeedbackModal isOpen onClose={onClose} title="Password Updated"
        description="Your password has been changed. Use it the next time you sign in." />
    );
  }

  return (
    <AccountPreviewDialog title="Change Password" onClose={() => { if (!pending) onClose(); }} onSubmit={submit} actions={
      <>
        <Button variant="secondary" disabled={pending} onClick={onClose}>Cancel</Button>
        <Button variant="brand" type="submit" disabled={pending} formNoValidate>Save password</Button>
      </>
    }>
      {pending && <MascotLoadingDialog label="Updating your password…" />}
      {error && <p role="alert" className="text-sm text-danger-dark">{error}</p>}
      {passwordFields.map(({ name, label, autoComplete }) => {
        const inputId = `${id}-${name}`;
        const fieldError = errors[name];
        const hintId = name === "newPassword" && showRequirements ? `${inputId}-hint` : "";
        const describedBy = [hintId, fieldError ? `${inputId}-error` : ""].filter(Boolean).join(" ");
        return (
          <div key={name} className="space-y-2">
            <label htmlFor={inputId} className="block text-sm font-semibold">{label}</label>
            <PasswordInput
              id={inputId}
              name={name}
              fieldLabel={label.toLowerCase()}
              autoComplete={autoComplete}
              required
              disabled={pending}
              aria-invalid={Boolean(fieldError)}
              aria-describedby={describedBy || undefined}
              inputClassName={inputClasses(Boolean(fieldError))}
              onChange={(event) => {
                if (name === "newPassword") setNewPassword(event.currentTarget.value);
                setErrors((current) => ({ ...current, [name]: undefined }));
              }}
            />
            {fieldError && <p id={`${inputId}-error`} role="alert" className="text-sm text-danger-dark">{fieldError}</p>}
            {hintId && <PasswordRequirements id={hintId} password={newPassword} />}
          </div>
        );
      })}
    </AccountPreviewDialog>
  );
}
