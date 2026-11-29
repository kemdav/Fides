import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/utils";

/** The one layout for summary cards: one per row on phones, side by side from tablet width up. */
export function MetricGrid({ columns = 4, className, ...props }: ComponentPropsWithoutRef<"div"> & { columns?: 3 | 4 }) {
  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-3 sm:gap-5",
        columns === 3 ? "md:grid-cols-3" : "sm:grid-cols-2 xl:grid-cols-4",
        className
      )}
      {...props}
    />
  );
}
