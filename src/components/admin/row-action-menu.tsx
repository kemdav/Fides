"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { Button, buttonClasses, type ButtonVariant } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Icon } from "./icon";

export type RowActionMenuItem = {
  label: string;
  tone?: "default" | "danger" | "primary" | "warning" | "success";
  dividerBefore?: boolean;
  disabled?: boolean;
} & ({ onClick: () => void; href?: never; newTab?: never; download?: never } | { href: string; onClick?: never; newTab?: boolean; download?: string });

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
  portalContainer?: HTMLElement;
  items: RowActionMenuItem[];
}

export function RowActionMenu({ label, isOpen, onClose, anchorEl, portalContainer, items }: RowActionMenuProps) {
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
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      anchorEl.focus({ preventScroll: true });
      onClose();
    };

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    window.addEventListener("scroll", onClose, true);
    window.addEventListener("resize", onClose);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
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
            <a key={item.label} href={item.href} download={item.download} target={item.newTab ? "_blank" : undefined} rel={item.newTab ? "noreferrer" : undefined}
              role="menuitem" tabIndex={-1} onClick={closeToAnchor} className={cn("block", className)}>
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
    portalContainer ?? document.body,
  );
}

const inlineVariants: Record<NonNullable<RowActionMenuItem["tone"]>, ButtonVariant> = {
  default: "secondary",
  warning: "secondary",
  danger: "danger",
  primary: "brand",
  success: "brand",
};

/** the row menu on desktop. on phones one or two actions are buttons and more open from a single Actions button */
export function RowActions({ label, items }: { label: string; items: RowActionMenuItem[] }) {
  const [anchor, setAnchor] = React.useState<HTMLButtonElement | null>(null);
  const visible = items.filter((item) => !item.disabled);
  if (visible.length === 0) return null;

  const inline = visible.length <= 2;
  const toggle = (event: React.MouseEvent<HTMLButtonElement>) => {
    const button = event.currentTarget;
    setAnchor((current) => (current ? null : button));
  };

  return (
    <div className="flex w-full gap-2 pt-2 md:justify-end md:pt-0">
      {inline ? (
        visible.map((item) => {
          const className = buttonClasses({ variant: inlineVariants[item.tone ?? "default"], size: "sm", className: "flex-1 md:hidden" });
          return item.href !== undefined ? (
            <a key={item.label} href={item.href} download={item.download} target={item.newTab ? "_blank" : undefined} rel={item.newTab ? "noreferrer" : undefined} className={className}>
              {item.label}
            </a>
          ) : (
            <button key={item.label} type="button" onClick={item.onClick} className={className}>
              {item.label}
            </button>
          );
        })
      ) : (
        <Button variant="secondary" size="sm" aria-label={label} aria-haspopup="menu" aria-expanded={anchor !== null} onClick={toggle} className="flex-1 md:hidden">
          <Icon name="more" weight="fill" className="size-5" />
          Actions
        </Button>
      )}
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={anchor !== null}
        onClick={toggle}
        className="hidden size-11 items-center justify-center rounded-lg text-glyph transition-colors hover:bg-mist focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burnt/40 md:flex"
      >
        <Icon name="more" weight="fill" className="size-6" />
      </button>
      <RowActionMenu label={label} isOpen={anchor !== null} onClose={() => setAnchor(null)} anchorEl={anchor} items={items} />
    </div>
  );
}
