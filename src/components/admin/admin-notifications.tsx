"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { attentionAction } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import { useAnchoredPopover } from "@/components/ui/use-anchored-popover";
import type { AdminAttention } from "@/features/notifications/model";
import { cn } from "@/lib/utils";
import { Icon } from "./icon";

/** the bell: what needs an administrator now, as a short list that links to each queue */
export function AdminNotifications({ initial, variant }: { initial: AdminAttention; variant: "row" | "icon" }) {
  const id = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [fresh, setFresh] = useState<{ from: AdminAttention; value: AdminAttention } | null>(null);
  const attention = fresh?.from === initial ? fresh.value : initial;
  const panelRef = useAnchoredPopover<HTMLDivElement>(open, triggerRef, { width: 340, maxHeight: 420, preferAbove: variant === "row" });
  const compact = variant === "icon";

  useEffect(() => {
    if (!open) return;
    let current = true;
    void attentionAction().then(
      (result) => {
        if (current && result.ok) setFresh({ from: initial, value: result.value });
      },
      // a dropped connection keeps the counts the page loaded with
      () => undefined
    );
    return () => {
      current = false;
    };
  }, [open, initial]);

  const { items, total } = attention;
  const label = total > 0 ? `Notifications, ${total} need attention` : "Notifications";

  return (
    <>
      <Button
        ref={triggerRef}
        variant="ghost"
        popoverTarget={id}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={compact ? label : undefined}
        className={cn(
          "aria-expanded:bg-mist",
          compact ? "relative size-11 shrink-0 rounded-lg p-0! text-glyph! hover:text-ink!" : "w-full justify-start gap-3 rounded-[9px] px-3 text-sm font-semibold text-body aria-expanded:text-burnt-dark"
        )}
      >
        <Icon name="bell" className="size-5" />
        {compact ? null : <span>Notifications</span>}
        {total > 0 ? (
          compact ? (
            <span aria-hidden="true" className="absolute right-1.5 top-1.5 grid min-w-4 place-items-center rounded-full bg-burnt px-1 text-xs font-semibold leading-4 text-on-burnt">
              {total}
            </span>
          ) : (
            <span className="ml-auto inline-flex min-w-6 items-center justify-center rounded-full bg-blush px-1.5 py-0.5 text-xs font-semibold text-burnt-dark">
              {total}
              <span className="sr-only"> need attention</span>
            </span>
          )
        ) : null}
      </Button>
      <div
        ref={panelRef}
        id={id}
        popover="auto"
        role="dialog"
        aria-labelledby={`${id}-title`}
        onToggle={(event) => setOpen(event.newState === "open")}
        className="fixed inset-auto z-50 m-0 overflow-y-auto overscroll-contain rounded-xl border border-hairline bg-white p-0 text-ink shadow-popover"
      >
        <div className="flex items-center justify-between gap-3 border-b border-hairline px-4 py-3">
          <h2 id={`${id}-title`} className="text-base font-semibold leading-6">
            Needs attention
          </h2>
          {total > 0 ? <span className="rounded-full bg-wash px-2.5 py-1 text-xs font-semibold leading-4">{total}</span> : null}
        </div>
        {items.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-muted">You are all caught up.</p>
        ) : (
          <ul className="flex flex-col">
            {items.map((item) => (
              <li key={item.key} className="border-b border-hairline last:border-b-0">
                <Link
                  href={item.href}
                  onClick={() => document.getElementById(id)?.hidePopover()}
                  className="flex min-h-14 items-center gap-3 px-4 py-3 transition-colors hover:bg-mist focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-burnt/40"
                >
                  <span className="grid min-w-8 place-items-center rounded-full bg-blush px-2 py-1 text-xs font-semibold text-burnt-dark">{item.count}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold leading-5">{item.label}</span>
                    <span className="block text-xs leading-4 text-muted">{item.detail}</span>
                  </span>
                  <Icon name="chevron-right" className="size-4 shrink-0 text-glyph" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
