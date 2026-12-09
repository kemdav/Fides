"use client";

import { useEffect, useId, useRef } from "react";
import type { JSX, KeyboardEvent } from "react";
import { inputClasses } from "@/components/ui/input";
import { REGISTRATION_CODE_LENGTH } from "@/lib/registration/options";
import { cn } from "@/lib/utils";

type Props = {
  digits: string[];
  onChange: (digits: string[]) => void;
  disabled: boolean;
  error?: string;
  label?: string;
  /** keep the label for screen readers only, when the surrounding text already says it */
  hideLabel?: boolean;
};

export function CustomerVerificationCode({ digits, onChange, disabled, error, label = "6-digit verification code", hideLabel = false }: Props): JSX.Element {
  const errorId = useId();
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    inputs.current[0]?.focus({ preventScroll: true });
  }, []);

  function focus(index: number): void {
    inputs.current[index]?.focus();
  }

  function enter(index: number, text: string): void {
    const incoming = text.replace(/\D/g, "").slice(0, REGISTRATION_CODE_LENGTH);
    if (!incoming) {
      if (!text) onChange(digits.map((digit, position) => position === index ? "" : digit));
      return;
    }

    const start = incoming.length === REGISTRATION_CODE_LENGTH ? 0 : index;
    const next = digits.map((digit, position) => incoming[position - start] ?? digit);
    onChange(next);
    focus(Math.min(start + incoming.length, REGISTRATION_CODE_LENGTH - 1));
  }

  function handleKey(event: KeyboardEvent<HTMLInputElement>, index: number): void {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      focus(index + (event.key === "ArrowLeft" ? -1 : 1));
    }
    if (event.key === "Backspace" && !digits[index] && index > 0) {
      event.preventDefault();
      onChange(digits.map((digit, position) => position === index - 1 ? "" : digit));
      focus(index - 1);
    }
  }

  return (
    <fieldset disabled={disabled} aria-describedby={error ? errorId : undefined} className="min-w-0 w-full space-y-2">
      <legend className={cn("text-sm font-semibold text-ink", hideLabel ? "sr-only" : "mb-2")}>{label}</legend>
      <div className="grid w-full grid-cols-6 gap-2 sm:gap-3">
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(input) => { inputs.current[index] = input; }}
            suppressHydrationWarning
            aria-label={`Digit ${index + 1} of ${REGISTRATION_CODE_LENGTH}`}
            aria-invalid={Boolean(error)}
            type="text"
            inputMode="numeric"
            autoComplete={index === 0 ? "one-time-code" : "off"}
            maxLength={index === 0 ? REGISTRATION_CODE_LENGTH : 1}
            value={digit}
            onFocus={(event) => event.currentTarget.select()}
            onChange={(event) => enter(index, event.currentTarget.value)}
            onKeyDown={(event) => handleKey(event, index)}
            onPaste={(event) => {
              event.preventDefault();
              const text = event.clipboardData.getData("text");
              if (text) enter(index, text);
            }}
            className={cn(inputClasses(Boolean(error)), "h-12 min-w-0 px-0 text-center text-lg tabular-nums sm:h-14", digit && !error && "border-burnt")}
          />
        ))}
      </div>
      {error && <p id={errorId} role="alert" className="text-sm text-danger-text">{error}</p>}
    </fieldset>
  );
}
