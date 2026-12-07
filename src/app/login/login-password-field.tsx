"use client";

import { useState, type InputHTMLAttributes } from "react";
import { Icon } from "@/components/admin/icon";
import { inputClasses } from "@/components/ui";
import { cn } from "@/lib/utils";

type LoginPasswordFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  id: string;
  label: string;
  error?: string;
  fieldLabel?: string;
};

export function LoginPasswordField({ id, label, error, fieldLabel = "password", ...props }: LoginPasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const toggleLabel = `${visible ? "Hide" : "Show"} ${fieldLabel}`;

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-semibold text-ink">
        <span className="opacity-80">{label}</span>
        <span aria-hidden className="text-danger-text opacity-80">
          *
        </span>
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          className={cn(inputClasses(!!error), "pr-12")}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((value) => !value)}
          aria-pressed={visible}
          aria-controls={id}
          aria-label={toggleLabel}
          title={toggleLabel}
          disabled={props.disabled}
          className="absolute right-1.5 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-glyph transition-colors hover:bg-burnt/10 hover:text-burnt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burnt/40 disabled:opacity-50"
        >
          <Icon name={visible ? "eye-off" : "eye"} weight="fill" className="size-5" />
        </button>
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="flex items-center gap-1.5 text-[13px] text-danger-text">
          <span aria-hidden className="size-3.5 shrink-0 rounded-full bg-danger text-center text-xs font-bold leading-[14px] text-white">
            !
          </span>
          {error}
        </p>
      ) : null}
    </div>
  );
}
