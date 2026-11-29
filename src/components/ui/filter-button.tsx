import type { ComponentPropsWithRef } from "react";
import { Icon } from "@/components/admin/icon";
import { cn } from "@/lib/utils";

/** The one "Filter" trigger for table toolbars. The dot shows that something is filtered. */
export function FilterButton({
  open,
  filtered,
  className,
  ...props
}: Omit<ComponentPropsWithRef<"button">, "type" | "children"> & { open: boolean; filtered: boolean }) {
  return (
    <button
      type="button"
      aria-expanded={open}
      className={cn(
        "inline-flex h-11 items-center gap-2 rounded-lg border bg-white px-3 text-sm font-semibold text-ink transition-colors hover:bg-mist",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burnt/40",
        open || filtered ? "border-burnt" : "border-hairline",
        className
      )}
      {...props}
    >
      <Icon name="filter" className="size-3.5 text-glyph" />
      <span>Filter</span>
      {filtered ? <span className="size-1.5 rounded-full bg-burnt" role="img" aria-label="Filters applied" /> : null}
      <Icon name="chevron-down" className={cn("size-3.5 text-glyph transition-transform", open && "rotate-180")} />
    </button>
  );
}
