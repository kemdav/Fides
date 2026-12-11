"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

let openModalCount = 0;
let previousOverflow = "";

const SIZES = {
  md: "w-[min(32rem,calc(100vw-2rem))]",
  form: "w-[min(540px,calc(100vw-2rem))]",
  wide: "w-[min(600px,calc(100vw-2rem))]",
} as const;

export type ModalSize = keyof typeof SIZES;

export type ModalProps = {
  /** Controls visibility. The parent owns this state. */
  open: boolean;
  /** Called when the dialog requests to close (Esc key, backdrop, close button). */
  onClose: () => void;
  /** Optional heading rendered at the top of the dialog. */
  title?: React.ReactNode;
  /** Optional supporting text rendered below the title. */
  description?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  unstyled?: boolean;
  ariaModal?: boolean;
  labelledBy?: string;
  describedBy?: string;
  /** Close when the dimmed backdrop is clicked. Leave off for dialogs that hold unsaved input. */
  closeOnBackdrop?: boolean;
  /** Panel width, capped at the screen width. Defaults to md for the styled surface. */
  size?: ModalSize;
};

/**
 * Modal built on the native `<dialog>` element, which provides focus trapping,
 * backdrop rendering and Esc handling. Use this for every dialog instead of
 * hand-rolling a fixed overlay. `unstyled` drops the default surface so the
 * caller can style the panel through `className` (it is centred automatically).
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  className,
  style,
  unstyled = false,
  ariaModal,
  labelledBy,
  describedBy,
  closeOnBackdrop = false,
  size,
}: ModalProps) {
  // the styled surface always has a width; an unstyled panel only when asked
  const width = size ?? (unstyled ? null : "md");
  const dialogRef = React.useRef<HTMLDialogElement>(null);
  const openRef = React.useRef(open);

  React.useEffect(() => {
    openRef.current = open;
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    if (openModalCount === 0) {
      previousOverflow = root.style.overflow;
      root.style.overflow = "hidden";
    }
    openModalCount += 1;
    return () => {
      openModalCount -= 1;
      if (openModalCount === 0) root.style.overflow = previousOverflow;
    };
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-modal={ariaModal ? "true" : undefined}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      style={style}
      onClose={(event) => {
        // ignore controlled closes and events queued before the dialog reopened
        if (openRef.current && !event.currentTarget.open) onClose();
      }}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (closeOnBackdrop && event.target === event.currentTarget) onClose();
      }}
      className={cn(
        "m-auto",
        width && SIZES[width],
        !unstyled && "rounded-lg border border-hairline bg-white p-6 text-ink shadow-lg",
        "backdrop:bg-black/40 backdrop:backdrop-blur-xs",
        className
      )}
    >
      {(title || description) && (
        <header className="mb-4 flex flex-col gap-1.5">
          {title ? <h2 className="text-lg font-semibold tracking-tight">{title}</h2> : null}
          {description ? <p className="text-sm text-subtle">{description}</p> : null}
        </header>
      )}

      {children}
    </dialog>
  );
}
