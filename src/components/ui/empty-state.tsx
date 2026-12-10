import type { ReactNode } from "react";
import { Icon } from "@/components/admin/icon";
import type { IconName } from "@/components/admin/icon";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  title: string;
  description: string;
  className?: string;
  compact?: boolean;
  /** defaults to an alert for load failures and a list for everything else */
  icon?: IconName;
  /** a button or link that gets the user going again */
  action?: ReactNode;
}

const FAILURE = /couldn.?t|could not|unable|failed|error|too many|unavailable|try again/i;

export function EmptyState({
  title,
  description,
  className,
  compact = false,
  icon,
  action,
}: EmptyStateProps) {
  const name: IconName = icon ?? (FAILURE.test(title) ? "alert" : "clipboard-list");

  return (
    <div className={cn("flex flex-col items-center justify-center text-center", compact ? "py-6" : "py-12", className)}>
      <span
        aria-hidden
        className={cn(
          "mb-4 grid shrink-0 place-items-center rounded-full bg-burnt/10 text-burnt-dark",
          compact ? "size-11" : "size-14",
        )}
      >
        <Icon name={name} className={compact ? "size-5" : "size-6"} />
      </span>
      <p className={cn("font-semibold text-ink", compact ? "text-base" : "text-lg")}>{title}</p>
      <p className="mt-1.5 max-w-sm text-sm leading-6 text-muted">{description}</p>
      {action ? <div className="mt-5 flex flex-wrap items-center justify-center gap-3">{action}</div> : null}
    </div>
  );
}
