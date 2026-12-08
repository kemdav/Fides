"use client";

import type { FormEventHandler, JSX, ReactNode } from "react";
import { Icon } from "@/components/admin/icon";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { Modal } from "./modal";
import type { ModalProps } from "./modal";

type DashboardModalProps = Pick<ModalProps, "open" | "onClose" | "labelledBy" | "className" | "closeOnBackdrop"> & {
  children: ReactNode;
  onSubmit?: FormEventHandler<HTMLFormElement>;
  busy?: boolean;
};

export function DashboardModal({ children, onSubmit, busy, className, ...props }: DashboardModalProps): JSX.Element {
  const layoutClasses = "flex max-h-[92dvh] flex-col";

  return (
    <Modal {...props} unstyled className={cn(
      "w-[calc(100%-1rem)] max-w-2xl overflow-hidden rounded-xl border border-hairline bg-white text-ink shadow-2xl sm:w-[calc(100%-2rem)]",
      className,
    )}>
      {onSubmit ? (
        <form className={layoutClasses} aria-busy={busy} onSubmit={onSubmit}>{children}</form>
      ) : (
        <div className={layoutClasses} aria-busy={busy}>{children}</div>
      )}
    </Modal>
  );
}

export function DashboardModalHeader({
  titleId, title, description, badge, icon, onClose, closeLabel = "Close dialog", busy, className,
}: {
  titleId: string;
  title: string;
  description?: ReactNode;
  badge?: ReactNode;
  icon?: ReactNode;
  onClose: () => void;
  closeLabel?: string;
  busy?: boolean;
  className?: string;
}): JSX.Element {
  return (
    <header className={cn("flex shrink-0 items-start justify-between gap-3 px-4 pb-3 pt-5 sm:px-6", className)}>
      {icon}
      <div className={cn("min-w-0", Boolean(icon) && "flex-1")}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 id={titleId} className="wrap-anywhere font-display text-2xl leading-tight sm:text-[30px]">{title}</h2>
          {badge}
        </div>
        {description && <div className="mt-1 text-sm text-muted">{description}</div>}
      </div>
      <Button autoFocus variant="ghost" onClick={onClose} disabled={busy} aria-label={closeLabel}
        className="size-10 shrink-0 p-0! text-muted">
        <Icon name="close" className="size-4" />
      </Button>
    </header>
  );
}

export function DashboardModalBody({ children, className }: { children: ReactNode; className?: string }): JSX.Element {
  return <div className={cn("min-h-0 space-y-5 overflow-y-auto overscroll-contain px-4 pb-3 pt-2 sm:px-6", className)}>{children}</div>;
}

export function DashboardModalFooter({ children, className }: { children: ReactNode; className?: string }): JSX.Element {
  return <footer className={cn("mt-2 flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-hairline px-4 py-4 sm:px-6 print:hidden", className)}>{children}</footer>;
}
