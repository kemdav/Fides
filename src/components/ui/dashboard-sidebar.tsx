"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { JSX, ReactNode } from "react";
import { Icon } from "@/components/admin/icon";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { MobileMenu } from "./mobile-menu";

type SidebarProps = {
  mobileBrand: ReactNode;
  mobileVariant?: "drawer" | "full-screen";
  brand: ReactNode;
  children: (close: () => void) => ReactNode;
  footer: (close: () => void) => ReactNode;
};

export function DashboardSidebar({ mobileBrand, mobileVariant = "drawer", brand, children, footer }: SidebarProps): JSX.Element {
  const id = useId();
  const usesDrawer = mobileVariant === "drawer";
  const [mobileOpen, setMobileOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  function close(): void {
    setMobileOpen(false);
  }

  useEffect(() => {
    if (!mobileOpen) return;
    const toggle = toggleRef.current;
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape" && !event.defaultPrevented &&
        !document.querySelector("dialog[open], [popover]:popover-open")) {
        setMobileOpen(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      toggle?.focus();
    };
  }, [mobileOpen]);

  return (
    <>
      {usesDrawer ? (
        <div className="sticky top-0 z-40 flex items-center justify-between gap-2 border-b border-hairline bg-white px-4 py-2.5 lg:hidden">
          <Button ref={toggleRef} variant="ghost" onClick={() => setMobileOpen(true)}
            className="size-10 shrink-0 p-0! text-body" aria-label="Toggle navigation menu" aria-expanded={mobileOpen} aria-controls={id}>
            <Icon name="grid" className="size-6" />
          </Button>
          <div className="min-w-0 text-center">{mobileBrand}</div>
          <span aria-hidden="true" className="size-10 shrink-0" />
        </div>
      ) : (
        <MobileMenu brand={mobileBrand}>
          {(closeMenu) => (
            <>
              {children(closeMenu)}
              {footer(closeMenu)}
            </>
          )}
        </MobileMenu>
      )}

      {mobileOpen && (
        <button type="button" tabIndex={-1} aria-label="Close navigation menu" onClick={close}
          className="fixed inset-0 z-40 bg-black/30 lg:hidden" />
      )}

      <aside id={id} className={cn(
          "w-[248px] shrink-0 flex-col gap-[clamp(4px,1vh,12px)] overflow-hidden border-r border-hairline bg-white p-4 lg:sticky lg:top-0 lg:z-10 lg:flex lg:h-dvh",
          usesDrawer && "fixed inset-y-0 left-0 z-50 flex transition-transform duration-200 motion-reduce:transition-none",
          usesDrawer && (mobileOpen ? "translate-x-0 shadow-2xl" : "invisible -translate-x-full lg:visible lg:translate-x-0"),
          !usesDrawer && "hidden",
        )}>
        <div className="flex shrink-0 items-start justify-between gap-1 border-b border-hairline pb-4">
          <div className="min-w-0">{brand}</div>
          {usesDrawer && (
            <Button ref={closeRef} variant="ghost" onClick={close} className="size-10 shrink-0 p-0! text-glyph lg:hidden"
              aria-label="Close navigation menu">
              <Icon name="close" className="size-5" />
            </Button>
          )}
        </div>
        <div className="-mx-1 min-h-0 overflow-y-auto overscroll-contain px-1">{children(close)}</div>
        {footer(close)}
      </aside>
    </>
  );
}
