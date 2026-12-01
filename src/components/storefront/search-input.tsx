"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/admin/icon";
import { clearSearch } from "@/components/ui/search-field";

export interface SearchInputProps {
  /** Placeholder text shown inside the input. */
  placeholder?: string;
  /** Callback fired on every keystroke with the current value. */
  onChange?: (value: string) => void;
  /** Additional class names for the wrapper. */
  className?: string;
}

function SearchIcon({ className }: { className?: string }) {
  return <Icon name="search" className={className} />;
}

export function SearchInput({
  placeholder = "Search Services",
  onChange,
  className,
}: SearchInputProps) {
  const [value, setValue] = useState("");
  const input = useRef<HTMLInputElement>(null);

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    setValue(e.target.value);
    onChange?.(e.target.value);
  }

  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-lg border border-transparent bg-mist px-4 py-3 transition-colors focus-within:border-burnt/50 focus-within:ring-2 focus-within:ring-burnt/20",
        className
      )}
    >
      <SearchIcon className="size-5 shrink-0 text-muted" />
      <input
        ref={input}
        type="search"
        value={value}
        onChange={handleChange}
        placeholder={placeholder}
        className="w-full bg-transparent text-base text-ink placeholder:text-muted focus:outline-none"
      />
      {value ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => clearSearch(input.current)}
          className="grid size-8 shrink-0 place-items-center rounded-md text-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burnt/40"
        >
          <Icon name="close" className="size-4" />
        </button>
      ) : null}
    </div>
  );
}
