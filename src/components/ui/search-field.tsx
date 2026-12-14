"use client";

import { useRef } from "react";
import { Icon } from "@/components/admin/icon";
import { cn } from "@/lib/utils";

/**
 * Empties a search input the way typing would, so its own onChange runs, and keeps focus there.
 * The browser's built-in clear button is hidden in globals.css because it cannot follow our icons.
 */
export function clearSearch(input: HTMLInputElement | null): void {
  if (!input) return;
  const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  setValue?.call(input, "");
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.focus();
}

/**
 * Shared toolbar search (44px, icon, full width on phones, roomy on desktop so the placeholder is never cut off).
 * Pass `className` for the wrapper (for example to change the desktop width).
 */
export function SearchField({
  className,
  inputClassName,
  value,
  ...props
}: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> & { inputClassName?: string }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className={cn("relative w-full sm:w-80", className)}>
      <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-glyph" />
      <input
        ref={input}
        type="search"
        value={value}
        className={cn(
          "h-11 w-full rounded-lg border border-hairline bg-white pl-10 text-sm text-body transition-colors placeholder:text-subtle hover:border-outline focus-visible:border-burnt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
          value ? "pr-10" : "pr-3.5",
          inputClassName
        )}
        {...props}
      />
      {value ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => clearSearch(input.current)}
          className="absolute right-1 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-glyph transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <Icon name="close" className="size-4" />
        </button>
      ) : null}
    </div>
  );
}
