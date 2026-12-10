"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { JSX } from "react";
import { Icon } from "@/components/admin/icon";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";

const TRANSITION_MS = 220;

export function TutorialCompletion({ returnFocus = null, description, onClose }: {
  returnFocus?: HTMLElement | null;
  description?: string;
  onClose: () => void;
}): JSX.Element {
  const titleId = useId();
  const descriptionId = useId();
  const doneButton = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const closing = useRef(false);
  const timer = useRef<number | null>(null);
  const [motionState, setMotionState] = useState<"entering" | "visible" | "closing">("entering");

  useLayoutEffect(() => {
    const activeElement = document.activeElement;
    previousFocus.current = returnFocus ?? (
      activeElement instanceof HTMLElement && activeElement !== document.body
        ? activeElement
        : null
    );

    const frame = window.requestAnimationFrame(() => {
      setMotionState("visible");
      doneButton.current?.focus({ preventScroll: true });
    });

    return () => {
      window.cancelAnimationFrame(frame);
      if (timer.current !== null) window.clearTimeout(timer.current);
      const target = previousFocus.current;
      window.requestAnimationFrame(() => {
        if (document.querySelector("dialog[open]")) return;
        if (target?.isConnected && !target.closest("[inert]")) {
          target.focus({ preventScroll: true });
          return;
        }

        const heading = document.querySelector<HTMLElement>("main h1");
        if (!heading) return;
        if (!heading.hasAttribute("tabindex")) heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      });
    };
  }, [returnFocus]);

  const close = useCallback((): void => {
    if (closing.current) return;
    closing.current = true;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onClose();
      return;
    }

    setMotionState("closing");
    timer.current = window.setTimeout(onClose, TRANSITION_MS);
  }, [onClose]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      close();
    }

    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [close]);

  return (
    <Modal
      open
      unstyled
      ariaModal
      onClose={close}
      labelledBy={titleId}
      describedBy={descriptionId}
      className={`tutorial-modal fixed inset-0 m-0 grid h-dvh max-h-none w-full max-w-none place-items-center overflow-x-hidden overflow-y-auto bg-transparent p-4 text-ink${motionState === "visible" ? " tutorial-modal--visible" : ""}${motionState === "closing" ? " tutorial-modal--closing" : ""}`}
    >
      <section
        data-tutorial-modal-panel
        data-state={motionState}
        inert={motionState === "closing"}
        className="w-full max-w-[28rem] overflow-y-auto rounded-2xl border bg-main p-5 shadow-popover sm:p-6"
        style={{
          borderColor: "color-mix(in srgb, var(--primary, var(--color-burnt)) 28%, var(--color-line))",
          boxShadow: "0 0 0 4px color-mix(in srgb, var(--primary, var(--color-burnt)) 12%, transparent), var(--shadow-popover)",
        }}
      >
        <div className="flex items-start gap-3">
          <span className="mt-1 flex size-11 shrink-0 items-center justify-center rounded-full bg-burnt/10 text-burnt">
            <Icon name="check-circle" className="size-5" />
          </span>
          <div className="min-w-0 flex-1 pt-1">
            <h2 id={titleId} className="text-xl font-semibold leading-snug text-ink">You&apos;re All Set!</h2>
          </div>
          <Button
            variant="ghost"
            size="xs"
            className="size-11 shrink-0 p-0!"
            aria-label="Close completion dialog"
            onClick={close}
          >
            <Icon name="close" className="size-5" />
          </Button>
        </div>

        <p id={descriptionId} className="mt-3 text-sm/6 text-body">
          {description ?? "You can revisit this guided tour anytime from your Account page whenever you need a refresher."}
        </p>

        <div className="mt-6 flex justify-end">
          <Button ref={doneButton} variant="brand" size="md" onClick={close}>Done</Button>
        </div>
      </section>
    </Modal>
  );
}
