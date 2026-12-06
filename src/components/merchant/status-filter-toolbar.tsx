import type { JSX, ReactNode } from "react";
import { Button } from "@/components/ui/button";

type StatusFilterToolbarProps<T extends string> = {
  label: string;
  options: readonly { value: T; label: string; count?: number }[];
  value: T;
  onChange: (value: T) => void;
  children: ReactNode;
};

export function StatusFilterToolbar<T extends string>({
  label, options, value, onChange, children,
}: StatusFilterToolbarProps<T>): JSX.Element {
  return (
    <div className="flex min-w-0 flex-col gap-3 px-4 py-3 sm:px-6 md:flex-row md:flex-wrap md:items-center md:justify-between">
      <div role="group" aria-label={label} className="flex flex-wrap gap-1 rounded-lg border border-hairline bg-mist p-1">
        {options.map((option) => (
          <Button
            key={option.value}
            variant="ghost"
            size="xs"
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
            className="flex-1 gap-1! px-2! text-xs! hover:bg-white/70 aria-pressed:bg-white aria-pressed:text-burnt aria-pressed:shadow-card-sm sm:px-3! sm:text-sm! md:flex-none"
          >
            {option.label}
            {option.count !== undefined && (
              <span className="rounded-full bg-mist px-1 text-xs text-muted tabular-nums sm:px-1.5">{option.count}</span>
            )}
          </Button>
        ))}
      </div>
      <div className="min-w-0 md:ml-auto md:min-w-64 md:max-w-80 md:flex-1 [&>*]:w-full!">{children}</div>
    </div>
  );
}
