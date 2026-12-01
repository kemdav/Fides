"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

// written out so the class names exist for the styles build
const breakpoints = {
  md: { query: "(min-width: 768px)", toggle: "md:hidden", panel: "md:hidden" },
  lg: { query: "(min-width: 1024px)", toggle: "lg:hidden", panel: "lg:hidden" },
} as const;

const iconButton =
  "flex size-11 flex-col items-center justify-center gap-1.5 rounded-lg text-burnt transition-colors hover:bg-mist focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burnt/40";

/**
 * The one small-screen navigation for admin and merchant: a top bar with the brand and a menu
 * button, opening a full-screen panel. Hidden from `lg` up, where the sidebar takes over.
 */
export function MobileMenu({
  brand,
  until = "lg",
  headerExtra,
  headerBelow,
  children,
}: {
  brand: ReactNode;
  /** the menu button is used below this width */
  until?: keyof typeof breakpoints;
  headerExtra?: ReactNode;
  headerBelow?: ReactNode;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  const size = breakpoints[until];

  useEffect(() => {
    if (!open) {
      if (wasOpen.current) toggleRef.current?.focus();
      wasOpen.current = false;
      return;
    }
    wasOpen.current = true;
    closeRef.current?.focus({ preventScroll: true });

    // dialogs opened from the menu manage the document element's scroll lock
    const body = document.body;
    const previous = body.style.overflow;
    body.style.overflow = "hidden";

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented &&
        !document.querySelector("dialog[open], [popover]:popover-open")) {
        setOpen(false);
      }
    };
    const wide = window.matchMedia(size.query);
    const onChange = () => wide.matches && setOpen(false);
    window.addEventListener("keydown", onKey);
    wide.addEventListener("change", onChange);

    return () => {
      body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", onChange);
    };
  }, [open, size.query]);

  const close = () => setOpen(false);

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-white lg:hidden">
        <div className="flex items-center justify-between gap-3 px-4 py-2 sm:px-6">
          <div className="min-w-0">{brand}</div>
          {headerExtra}
          <button
            ref={toggleRef}
            type="button"
            aria-expanded={open}
            aria-controls={menuId}
            aria-label="Open menu"
            onClick={() => setOpen(true)}
            className={cn(iconButton, "shrink-0", size.toggle)}
          >
            <span className="h-0.5 w-6 rounded bg-current" />
            <span className="h-0.5 w-6 rounded bg-current" />
            <span className="h-0.5 w-6 rounded bg-current" />
          </button>
        </div>
        {headerBelow}
      </header>

      <div
        id={menuId}
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        inert={!open}
        className={cn(
          "fixed inset-0 z-50 flex flex-col bg-white duration-300 ease-out motion-reduce:transition-none",
          size.panel,
          open ? "visible translate-x-0 transition-transform" : "invisible translate-x-full transition-[transform,visibility]"
        )}
      >
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2 sm:px-6">
          <div className="min-w-0">{brand}</div>
          <button ref={closeRef} type="button" aria-label="Close menu" onClick={close} className={cn(iconButton, "shrink-0")}>
            <span className="h-0.5 w-6 translate-y-1 rotate-45 rounded bg-current" />
            <span className="h-0.5 w-6 -translate-y-1 -rotate-45 rounded bg-current" />
          </button>
        </div>
        <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 pb-6 pt-4 sm:px-6">{children(close)}</div>
      </div>
    </>
  );
}
