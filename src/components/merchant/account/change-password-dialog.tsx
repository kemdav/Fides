import { useId, useState, type FormEvent, type JSX } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { registrationPasswordRules } from "@/lib/registration/schema";
import { AccountPreviewDialog } from "./account-preview-dialog";

const passwordFields = [
  { name: "currentPassword", label: "Current password" },
  { name: "newPassword", label: "New password" },
  { name: "confirmPassword", label: "Confirm new password" },
] as const;

const passwordChangeSchema = z
  .object({
    currentPassword: z.string().refine((value) => value.trim().length > 0, "Enter your current password."),
    newPassword: z.string().min(1, "Enter a new password.").refine(
      (value) => registrationPasswordRules.every((rule) => rule.passes(value)),
      "Your new password must meet the requirements below.",
    ),
    confirmPassword: z.string().min(1, "Confirm your new password."),
  })
  .refine(({ currentPassword, newPassword }) => !newPassword || currentPassword !== newPassword, {
    path: ["newPassword"],
    message: "Choose a password different from your current one.",
  })
  .refine(({ newPassword, confirmPassword }) => !newPassword || !confirmPassword || newPassword === confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

type PasswordErrors = Partial<Record<keyof z.infer<typeof passwordChangeSchema>, string[]>>;

export function ChangePasswordDialog({ onClose, onConfirm }: { onClose: () => void; onConfirm: () => void }): JSX.Element {
  const id = useId();
  const [errors, setErrors] = useState<PasswordErrors>({});

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const result = passwordChangeSchema.safeParse(Object.fromEntries(values));

    if (result.success) {
      onConfirm();
      return;
    }

    const fieldErrors = z.flattenError(result.error).fieldErrors;
    setErrors(fieldErrors);
    const firstInvalid = passwordFields.find(({ name }) => fieldErrors[name]);
    const input = firstInvalid && form.elements.namedItem(firstInvalid.name);
    if (input instanceof HTMLInputElement) input.focus();
  }

  return (
    <AccountPreviewDialog title="Change Password" description="Use sample passwords to preview this flow." onClose={onClose}
      onSubmit={submit} actions={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant="brand" type="submit" formNoValidate>Save password</Button>
        </>
      }>
      {passwordFields.map(({ name, label }) => {
        const inputId = `${id}-${name}`;
        const error = errors[name]?.[0];
        const hintId = name === "newPassword" ? `${inputId}-hint` : "";
        const describedBy = [hintId, error ? `${inputId}-error` : ""].filter(Boolean).join(" ");

        return (
          <div key={name} className="space-y-2">
            <label htmlFor={inputId} className="block text-sm font-semibold">{label}</label>
            <PasswordInput
              id={inputId}
              name={name}
              fieldLabel={label.toLowerCase()}
              autoComplete="off"
              required
              aria-invalid={Boolean(error)}
              aria-describedby={describedBy || undefined}
              inputClassName={inputClasses(Boolean(error))}
              onChange={() => setErrors((current) => ({ ...current, [name]: undefined }))}
            />
            {error && <p id={`${inputId}-error`} role="alert" className="text-sm text-danger-dark">{error}</p>}
            {hintId && <p id={hintId} className="text-xs text-muted">Use at least 8 characters, including an uppercase letter, a number, and a special character.</p>}
          </div>
        );
      })}
    </AccountPreviewDialog>
  );
}

