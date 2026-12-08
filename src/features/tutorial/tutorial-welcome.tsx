"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { JSX } from "react";
import { Icon } from "@/components/admin/icon";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { cn } from "@/lib/utils";
import type { TutorialWelcomeCopy } from "./types";

type ExitAction = "start" | "dismiss";

const WELCOME_TRANSITION_MS = 220;

export function TutorialWelcome({ copy, returnFocus = null, onStart, onDismiss }: {
  copy: TutorialWelcomeCopy;
  returnFocus?: HTMLElement | null;
  onStart: () => void;
  onDismiss: () => void;
}): JSX.Element {
  const titleId = useId();
  const descriptionId = useId();
  const startButton = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const exitAction = useRef<ExitAction | null>(null);
  const exitTimer = useRef<number | null>(null);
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
      startButton.current?.focus({ preventScroll: true });
    });

    return () => {
      window.cancelAnimationFrame(frame);
      if (exitTimer.current !== null) window.clearTimeout(exitTimer.current);
      if (exitAction.current !== "dismiss") return;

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

  const exit = useCallback((action: ExitAction): void => {
    if (exitAction.current !== null) return;
    exitAction.current = action;

    const finish = action === "start" ? onStart : onDismiss;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finish();
      return;
    }

    setMotionState("closing");
    exitTimer.current = window.setTimeout(finish, WELCOME_TRANSITION_MS);
  }, [onDismiss, onStart]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      exit("dismiss");
    }

    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [exit]);

  return (
    <Modal
      open
      unstyled
      ariaModal
      onClose={() => exit("dismiss")}
      labelledBy={titleId}
      describedBy={descriptionId}
      className={cn(
        "tutorial-modal fixed inset-0 m-0 grid h-dvh max-h-none w-full max-w-none place-items-center overflow-x-hidden overflow-y-auto bg-transparent p-4 text-ink",
        motionState === "visible" && "tutorial-modal--visible",
        motionState === "closing" && "tutorial-modal--closing",
      )}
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
            <Icon name="sparkles" className="size-5" />
          </span>
          <div className="min-w-0 flex-1 pt-1">
            <h2 id={titleId} className="text-xl font-semibold leading-snug text-ink">{copy.title}</h2>
          </div>
          <Button
            variant="ghost"
            size="xs"
            className="size-11 shrink-0 p-0!"
            aria-label="Skip tutorial"
            onClick={() => exit("dismiss")}
          >
            <Icon name="close" className="size-5" />
          </Button>
        </div>

        <p id={descriptionId} className="mt-3 text-sm/6 text-body">{copy.description}</p>

        <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-mist px-3 py-1.5 text-xs font-medium text-muted">
          <Icon name="clock" className="size-4" />
          Takes ~1 min
        </span>

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" size="md" onClick={() => exit("dismiss")}>
            Skip for Now
          </Button>
          <Button ref={startButton} variant="brand" size="md" onClick={() => exit("start")}>
            Start Tour
            <Icon name="arrow-right" className="size-4" />
          </Button>
        </div>
      </section>
    </Modal>
  );
}
