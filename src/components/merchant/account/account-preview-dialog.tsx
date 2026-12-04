"use client";

import { useId, useRef, useState, type FormEventHandler, type JSX, type ReactNode, type RefObject } from "react";
import { Icon } from "@/components/admin/icon";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";

export function useAccountPreviewDialog<Dialog>(fallbackFocus?: RefObject<HTMLElement | null>): {
  dialog: Dialog | null;
  open: (next: Dialog, trigger?: HTMLButtonElement) => void;
  close: () => void;
} {
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);

  function open(next: Dialog, trigger?: HTMLButtonElement): void {
    if (trigger) opener.current = trigger;
    setDialog(next);
  }

  function close(): void {
    const trigger = opener.current;
    setDialog(null);
    window.requestAnimationFrame(() => {
      // removing an open native dialog can send focus back to the document body
      if (document.activeElement === document.body) {
        (trigger?.isConnected && !trigger.disabled ? trigger : fallbackFocus?.current)?.focus({ preventScroll: true });
      }
    });
  }

  return { dialog, open, close };
}

export function AccountPreviewDialog({ title, description, context, children, actions, onClose, onSubmit }: {
  title: string;
  description?: string;
  context?: string;
  children: ReactNode;
  actions: ReactNode;
  onClose: () => void;
  onSubmit?: FormEventHandler<HTMLFormElement>;
}): JSX.Element {
  const titleId = useId();
  const layout = "flex max-h-[calc(100dvh-1rem)] min-w-0 flex-col sm:max-h-[calc(100dvh-2rem)]";
  const content = (
    <>
      <header className="flex shrink-0 items-start justify-between gap-3 px-4 pt-5 pb-3 sm:px-6">
        <div className="min-w-0">
          <h2 id={titleId} className="wrap-anywhere font-display text-2xl leading-tight sm:text-[30px]">{title}</h2>
          {description && <p className="mt-1 text-sm text-muted">{description}</p>}
          {context && <p className="mt-2 wrap-anywhere text-xs font-medium text-muted">{context}</p>}
        </div>
        <Button autoFocus variant="ghost" aria-label="Close dialog" onClick={onClose} className="size-10 shrink-0 p-0! text-muted">
          <Icon name="close" className="size-4" />
        </Button>
      </header>
      <div className="min-h-0 space-y-4 overflow-y-auto px-4 pt-2 pb-4 sm:px-6">{children}</div>
      <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-hairline px-4 py-4 sm:px-6">
        {actions}
      </footer>
    </>
  );

  return (
    <Modal open unstyled labelledBy={titleId} onClose={onClose}
      className="w-[calc(100%-1rem)] max-w-lg overflow-hidden rounded-xl border border-hairline bg-white text-ink shadow-2xl sm:w-[calc(100%-2rem)]">
      {onSubmit ? <form className={layout} onSubmit={onSubmit}>{content}</form> : <div className={layout}>{content}</div>}
    </Modal>
  );
}
