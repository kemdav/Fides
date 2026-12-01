import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/utils";

/** Summary cards use two columns on phones and expand at wider breakpoints. */
export function MetricGrid({ columns = 4, className, ...props }: ComponentPropsWithoutRef<"div"> & { columns?: 3 | 4 }) {
  return (
    <div
      className={cn(
        "grid grid-cols-2 gap-3 sm:gap-5",
        columns === 3 ? "md:grid-cols-3" : "xl:grid-cols-4",
        className
      )}
      {...props}
    />
  );
}
