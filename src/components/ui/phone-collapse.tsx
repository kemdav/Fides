"use client";

import { useId, useState, type ReactNode } from "react";
import { Icon } from "@/components/admin/icon";
import { cn } from "@/lib/utils";

/**
 * Folds a secondary section away on phones so the page is not several screens long.
 * From tablet width up it is always open and this adds nothing.
 */
export function PhoneCollapse({
  title,
  defaultOpen = false,
  className,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();

  return (
    <div className={cn("min-w-0", className)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between gap-3 rounded-[10px] bg-white px-4 py-3 text-left text-base font-semibold shadow-card-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burnt/40 md:hidden"
      >
        <span className="min-w-0 break-words">{title}</span>
        <Icon name="chevron-down" className={cn("size-4 shrink-0 text-glyph transition-transform", open && "rotate-180")} />
      </button>
      {/* the button already names the section, so its own heading is not repeated on phones */}
      <div id={id} className={cn("max-md:mt-2 max-md:[&_h2]:sr-only", !open && "max-md:hidden")}>
        {children}
      </div>
    </div>
  );
}
