"use client";

import { useLayoutEffect, useRef, type TableHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/**
 * A table that turns each row into a card on phones (styles: `.stack-table` in globals.css).
 * Cell labels are copied from the column headings, so rows need nothing extra.
 */
export function StackTable({ className, ...props }: TableHTMLAttributes<HTMLTableElement>) {
  const ref = useRef<HTMLTableElement>(null);

  useLayoutEffect(() => {
    const table = ref.current;
    if (!table) return;
    const label = () => {
      const headings = [...(table.tHead?.rows[0]?.cells ?? [])].map((cell) => cell.textContent?.trim() ?? "");
      for (const body of table.tBodies) {
        for (const row of body.rows) {
          [...row.cells].forEach((cell, index) => {
            if (cell.colSpan === 1) cell.dataset.label = headings[index] ?? "";
          });
        }
      }
    };
    label();
    const observer = new MutationObserver(label);
    observer.observe(table, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  return <table ref={ref} className={cn("stack-table", className)} {...props} />;
}
