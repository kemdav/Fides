"use client";

import { useId } from "react";
import type { ComponentPropsWithoutRef, CSSProperties, ReactNode, Ref } from "react";
import { Icon } from "@/components/admin/icon";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { cn } from "@/lib/utils";

export const catalogDialogBodyClass = "min-h-0 space-y-5 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6 sm:py-6";
export const catalogDialogFooterClass = "flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-hairline px-4 py-4 sm:px-6";
export const catalogDialogErrorClass = "rounded-lg bg-danger-bg p-3 text-sm text-danger-dark";

export function CatalogDialog({ title, description, onClose, busy, ref, headerProps, style, children }: {
  title: string;
  description: string;
  onClose: () => void;
  busy: boolean;
  ref?: Ref<HTMLDivElement>;
  headerProps?: ComponentPropsWithoutRef<"div">;
  style?: CSSProperties;
  children: ReactNode;
}): React.JSX.Element {
  const titleId = useId();
  const { className, ...header } = headerProps ?? {};

  return (
    <Modal open onClose={onClose} unstyled labelledBy={titleId} style={style}
      className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-[14px] border border-line bg-white text-ink shadow-2xl">
      <header className="flex shrink-0 items-start justify-between gap-3 border-b border-hairline px-4 pb-4 pt-5 sm:px-6 sm:pb-5 sm:pt-6">
        <div {...header} ref={ref} className={cn("min-w-0 flex-1", className)}>
          <h2 id={titleId} className="font-display text-[26px] leading-[34px] text-ink">{title}</h2>
          <p className="mt-1 text-sm text-muted">{description}</p>
        </div>
        <Button variant="ghost" size="sm" onClick={onClose} disabled={busy} aria-label="Close"
          className="size-8 shrink-0 rounded-lg p-0 text-glyph hover:text-ink max-md:w-11">
          <Icon name="close" className="size-5" />
        </Button>
      </header>
      {children}
    </Modal>
  );
}
