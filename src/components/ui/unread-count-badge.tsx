import type { JSX } from "react";

export function UnreadCountBadge({ count, description = "unread" }: { count: number; description?: string }): JSX.Element {
  return (
    <span className="ml-auto inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-brand-tint px-1.5 text-xs font-medium tabular-nums text-burnt">
      {count}<span className="sr-only"> {description}</span>
    </span>
  );
}
