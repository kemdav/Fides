"use client";

import { useId } from "react";
import type { ReactElement } from "react";
import { inputClasses } from "@/components/ui";
import { cn } from "@/lib/utils";

export type BookingContact = { customerName: string; customerEmail: string; customerPhone: string; notes: string };
export type BookingContactErrors = Partial<Record<keyof BookingContact, string>>;

type Props = {
  contact: BookingContact;
  errors: BookingContactErrors;
  disabled: boolean;
  onChange: (field: keyof BookingContact, value: string) => void;
};

const FIELDS = [
  { name: "customerName", label: "Full name", type: "text", autoComplete: "name", maxLength: 120, wide: true },
  { name: "customerEmail", label: "Email address", type: "email", autoComplete: "email", maxLength: 200, wide: false },
  { name: "customerPhone", label: "Mobile number", type: "tel", autoComplete: "tel", maxLength: 30, wide: false },
] as const;

export function BookingContactFields({ contact, errors, disabled, onChange }: Props): ReactElement {
  const baseId = useId();
  const errorProps = (name: keyof BookingContact) =>
    errors[name] ? { "aria-invalid": true, "aria-describedby": `${baseId}-${name}-error` } : {};
  const errorLine = (name: keyof BookingContact) =>
    errors[name] ? <p id={`${baseId}-${name}-error`} className="mt-1 text-xs font-medium text-danger">{errors[name]}</p> : null;

  return (
    <fieldset disabled={disabled} className="mt-6">
      <legend className="text-base font-semibold text-ink">Your details</legend>
      <p className="mt-1 text-sm text-muted">We email your booking details and check-in code here.</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {FIELDS.map((field) => (
          <div key={field.name} className={field.wide ? "sm:col-span-2" : undefined}>
            <label htmlFor={`${baseId}-${field.name}`} className="text-sm font-semibold text-ink">{field.label}</label>
            <input
              id={`${baseId}-${field.name}`}
              name={field.name}
              type={field.type}
              autoComplete={field.autoComplete}
              maxLength={field.maxLength}
              required
              value={contact[field.name]}
              onChange={(event) => onChange(field.name, event.target.value)}
              className={cn(inputClasses(Boolean(errors[field.name])), "mt-2")}
              {...errorProps(field.name)}
            />
            {errorLine(field.name)}
          </div>
        ))}
        <div className="sm:col-span-2">
          <label htmlFor={`${baseId}-notes`} className="text-sm font-semibold text-ink">
            Notes <span className="font-normal text-muted">(optional)</span>
          </label>
          <textarea
            id={`${baseId}-notes`}
            name="notes"
            maxLength={500}
            value={contact.notes}
            onChange={(event) => onChange("notes", event.target.value)}
            className={cn(inputClasses(Boolean(errors.notes), true), "mt-2 min-h-24")}
            {...errorProps("notes")}
          />
          {errorLine("notes")}
        </div>
      </div>
    </fieldset>
  );
}
