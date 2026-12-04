"use client";

import type { JSX, ReactNode } from "react";
import { Icon } from "@/components/admin/icon";
import { Button } from "./button";
import { Modal } from "./modal";

export function DashboardModal({ open, onClose, titleId, children }: {
  open: boolean;
  onClose: () => void;
  titleId: string;
  children: ReactNode;
}): JSX.Element {
  return (
    <Modal open={open} onClose={onClose} labelledBy={titleId} unstyled
      className="w-[calc(100%-1rem)] max-w-2xl overflow-hidden rounded-xl border border-hairline bg-white text-ink shadow-2xl sm:w-[calc(100%-2rem)]">
      <div className="flex max-h-[92dvh] flex-col">{children}</div>
    </Modal>
  );
}

export function DashboardModalHeader({ titleId, title, description, badge, onClose }: {
  titleId: string;
  title: string;
  description: string;
  badge?: ReactNode;
  onClose: () => void;
}): JSX.Element {
  return (
    <header className="flex shrink-0 items-start justify-between gap-3 px-4 pt-5 pb-3 sm:px-6">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 id={titleId} className="wrap-anywhere font-display text-2xl leading-tight sm:text-[30px]">{title}</h2>
          {badge}
        </div>
        <p className="mt-1 text-sm text-muted">{description}</p>
      </div>
      <Button autoFocus variant="ghost" onClick={onClose} aria-label="Close dialog" className="size-11 shrink-0 p-0 text-muted">
        <Icon name="close" className="size-4" />
      </Button>
    </header>
  );
}

export function DashboardModalBody({ children }: { children: ReactNode }): JSX.Element {
  return <div className="min-h-0 space-y-5 overflow-y-auto overscroll-contain px-4 pt-2 pb-3 sm:px-6">{children}</div>;
}

export function DashboardModalFooter({ children }: { children: ReactNode }): JSX.Element {
  return (
    <footer className="mt-2 flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-hairline px-4 py-4 max-sm:[&>*]:flex-1 sm:px-6">
      {children}
    </footer>
  );
}
