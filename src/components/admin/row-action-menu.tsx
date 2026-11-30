"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

export type RowActionMenuItem = {
  label: string;
  tone?: "default" | "danger" | "primary" | "warning" | "success";
  dividerBefore?: boolean;
  disabled?: boolean;
} & ({ onClick: () => void; href?: never } | { href: string; onClick?: never });

const menuTones: Record<NonNullable<RowActionMenuItem["tone"]>, string> = {
  default: "text-ink hover:bg-mist",
  danger: "text-danger-dark hover:bg-danger-bg",
  primary: "text-burnt-dark hover:bg-mist",
  warning: "text-warn-fg hover:bg-warn-bg",
  success: "text-success hover:bg-wash",
};

export interface RowActionMenuProps {
  label: string;
  isOpen: boolean;
  onClose: () => void;
  anchorEl: HTMLElement | null;
  items: RowActionMenuItem[];
}

export function RowActionMenu({ label, isOpen, onClose, anchorEl, items }: RowActionMenuProps) {
  const menuRef = React.useRef<HTMLDivElement>(null);
  const visibleItems = items.filter((item) => !item.disabled);

  React.useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!isOpen || !anchorEl || !menu) return;

    const anchor = anchorEl.getBoundingClientRect();
    const { width, height } = menu.getBoundingClientRect();
    const below = anchor.bottom + 4;
    const top = below + height > window.innerHeight - 8 ? anchor.top - height - 4 : below;
    const left = Math.min(anchor.right - width, window.innerWidth - width - 8);
    menu.style.top = Math.max(8, top) + "px";
    menu.style.left = Math.max(8, left) + "px";
    menu.style.visibility = "visible";
    menu.querySelector<HTMLElement>("[role=menuitem]")?.focus({ preventScroll: true });
  }, [isOpen, anchorEl, visibleItems.length]);

  React.useEffect(() => {
    if (!isOpen || !anchorEl) return;

    const closeOnOutsideClick = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!anchorEl.contains(target) && !menuRef.current?.contains(target)) onClose();
    };

    document.addEventListener("pointerdown", closeOnOutsideClick);
    window.addEventListener("scroll", onClose, true);
    window.addEventListener("resize", onClose);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      window.removeEventListener("scroll", onClose, true);
      window.removeEventListener("resize", onClose);
    };
  }, [isOpen, anchorEl, onClose]);

  if (!isOpen || !anchorEl || visibleItems.length === 0) return null;

  const closeToAnchor = () => {
    anchorEl.focus({ preventScroll: true });
    onClose();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape" || event.key === "Tab") {
      if (event.key === "Escape") event.preventDefault();
      closeToAnchor();
      return;
    }

    const options = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("[role=menuitem]"));
    const current = options.findIndex((option) => option === event.target);
    const last = options.length - 1;
    let next: number;
    switch (event.key) {
      case "ArrowDown": next = current === last ? 0 : current + 1; break;
      case "ArrowUp": next = current <= 0 ? last : current - 1; break;
      case "Home": next = 0; break;
      case "End": next = last; break;
      default: return;
    }
    event.preventDefault();
    options[next]?.focus({ preventScroll: true });
  };

  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      aria-label={label}
      onKeyDown={handleKeyDown}
      className="invisible fixed z-50 w-44 rounded-[10px] border border-hairline bg-white py-1 shadow-lg"
    >
      {visibleItems.map((item) => {
        const className = cn(
          "w-full px-4 py-2 text-left text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-burnt/40",
          menuTones[item.tone ?? "default"],
          item.dividerBefore && "mt-1 border-t border-hairline",
        );

        if (item.href !== undefined) {
          return (
            <a key={item.label} href={item.href} role="menuitem" tabIndex={-1} onClick={closeToAnchor} className={cn("block", className)}>
              {item.label}
            </a>
          );
        }

        return (
          <button
            key={item.label}
            type="button"
            role="menuitem"
            tabIndex={-1}
            onClick={() => {
              closeToAnchor();
              item.onClick();
            }}
            className={className}
          >
            {item.label}
          </button>
        );
      })}
    </div>,
    document.body,
  );
}
