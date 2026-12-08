import { useId, useState, useTransition, type FormEvent, type JSX } from "react";
import { changeAccountPasswordAction } from "@/app/actions/merchant-account";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { passwordChangeSchema } from "@/features/merchant-account/schema";
import { fieldErrorsFrom } from "@/lib/result";
import type { FieldErrors } from "@/lib/result";
import { AccountPreviewDialog } from "./account-preview-dialog";

const passwordFields = [
  { name: "currentPassword", label: "Current password", autoComplete: "current-password" },
  { name: "newPassword", label: "New password", autoComplete: "new-password" },
  { name: "confirmPassword", label: "Confirm new password", autoComplete: "new-password" },
] as const;

export function ChangePasswordDialog({ slug, onClose, onConfirm }: {
  slug: string;
  onClose: () => void;
  onConfirm: () => void;
}): JSX.Element {
  const id = useId();
  const [errors, setErrors] = useState<Partial<FieldErrors>>({});
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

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
        if (saved.ok) onConfirm();
        else {
          setErrors(saved.fieldErrors ?? {});
          setError(saved.error);
        }
      } catch {
        setError("Could not change your password. Try again.");
      }
    });
  }

  return (
    <AccountPreviewDialog title="Change Password" onClose={() => { if (!pending) onClose(); }} onSubmit={submit} actions={
      <>
        <Button variant="secondary" disabled={pending} onClick={onClose}>Cancel</Button>
        <Button variant="brand" type="submit" disabled={pending} formNoValidate>{pending ? "Saving…" : "Save password"}</Button>
      </>
    }>
      {error && <p role="alert" className="text-sm text-danger-dark">{error}</p>}
      {passwordFields.map(({ name, label, autoComplete }) => {
        const inputId = `${id}-${name}`;
        const fieldError = errors[name];
        const hintId = name === "newPassword" ? `${inputId}-hint` : "";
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
              onChange={() => setErrors((current) => ({ ...current, [name]: undefined }))}
            />
            {fieldError && <p id={`${inputId}-error`} role="alert" className="text-sm text-danger-dark">{fieldError}</p>}
            {hintId && <p id={hintId} className="text-xs text-muted">Use at least 8 characters, including an uppercase letter, a number, and a special character.</p>}
          </div>
        );
      })}
    </AccountPreviewDialog>
  );
}
