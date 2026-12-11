"use client";

import { useEffect, useEffectEvent, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { JSX } from "react";
import { Icon } from "@/components/admin/icon";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { useAnchoredPopover } from "@/components/ui/use-anchored-popover";
import { cn } from "@/lib/utils";
import { MerchantTutorialSpotlight } from "./merchant-tutorial-spotlight";
import { TutorialSpotlight } from "./tutorial-spotlight";
import { measureTutorialTarget } from "./tutorial-target-geometry";
import type { TutorialStep } from "./types";
import type { TutorialSelection, TutorialTargets } from "./use-tutorial-targets";

type TutorialCardProps = {
  step: TutorialStep;
  index: number;
  total: number;
  targets: TutorialTargets | null;
  anchorFallback: HTMLElement | null;
  direction: "forward" | "backward";
  isStepReady: boolean;
  initialEntrance: boolean;
  entrySelection: TutorialSelection;
  pending: boolean;
  transitioning: boolean;
  modal: boolean;
  merchant: boolean;
  reserveBookingSpace: boolean;
  onBack: () => void;
  onNext: () => void;
  onSkip: () => void;
};

export function TutorialCard({ step, index, total, targets, anchorFallback, direction, isStepReady, initialEntrance, entrySelection, pending, transitioning, modal, merchant, reserveBookingSpace, onBack, onNext, onSkip }: TutorialCardProps): JSX.Element {
  const titleId = useId();
  const descriptionId = useId();
  const progressId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const previousMerchantAnchorRef = useRef<HTMLElement | null>(null);
  const retaining = merchant && pending && !initialEntrance && anchorFallback !== null;
  const target = targets?.anchor ?? (transitioning && (!merchant || retaining) ? anchorFallback : null);
  const anchor = useMemo(() => ({ current: target }), [target]);
  const [enteredSelection, setEnteredSelection] = useState<TutorialSelection | null>(null);
  const entranceVisible = !initialEntrance || enteredSelection === entrySelection;
  const panel = useAnchoredPopover<HTMLDivElement>(Boolean(target), anchor, {
    width: merchant ? 384 : 352, maxHeight: 460, fitContent: true, gap: merchant ? 18 : 16, pointer: true,
    animatePosition: true, positionImmediately: initialEntrance && !entranceVisible,
    smartPlacement: true, measureTrigger: measureTutorialTarget,
    desktopMinWidth: merchant ? 640 : undefined, fallbackToBottom: merchant,
  });
  const progress = `${step.section} · Step ${index + 1} of ${total}`;
  const last = index + 1 === total;
  const isModal = modal && !step.interactive;
  const dismiss = useEffectEvent(onSkip);
  const restoreOnClose = useRef(false);
  const previousMobileHeight = useRef<number | null>(null);
  const bookingSpacer = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const card = panel.current;
    const spacer = bookingSpacer.current;
    if (!reserveBookingSpace || !card || !spacer) return;
    const root = document.documentElement;
    const previousPadding = root.style.scrollPaddingBottom;
    const update = (): void => {
      const padding = `${card.offsetHeight + 16}px`;
      spacer.style.height = padding;
      root.style.scrollPaddingBottom = padding;
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(card);
    return () => {
      observer.disconnect();
      root.style.scrollPaddingBottom = previousPadding;
    };
  }, [panel, reserveBookingSpace]);

  useLayoutEffect(() => {
    if (!isStepReady || !initialEntrance) return;
    const frame = requestAnimationFrame(() => setEnteredSelection(entrySelection));
    return () => cancelAnimationFrame(frame);
  }, [entrySelection, initialEntrance, isStepReady]);

  useLayoutEffect(() => {
    if (merchant && pending) return;
    const card = heading.current?.closest<HTMLElement>("[data-tutorial-card]");
    if (!card) return;
    const mobile = window.matchMedia(merchant ? "(width < 40rem)" : "(max-width: 1023px)").matches;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const nextHeight = card.getBoundingClientRect().height;
    const previousHeight = previousMobileHeight.current;

    if (!mobile || reducedMotion || previousHeight === null || Math.abs(previousHeight - nextHeight) < 1) {
      card.style.removeProperty("height");
      previousMobileHeight.current = mobile ? nextHeight : null;
      return;
    }

    card.style.height = `${previousHeight}px`;
    if (merchant) card.dataset.merchantTourResizing = "true";
    void card.offsetHeight;
    const frame = requestAnimationFrame(() => { card.style.height = `${nextHeight}px`; });
    function finishResize(): void {
      if (!card) return;
      delete card.dataset.merchantTourResizing;
      card.style.removeProperty("height");
    }
    const timer = window.setTimeout(() => {
      finishResize();
      previousMobileHeight.current = card.getBoundingClientRect().height;
    }, merchant ? 320 : 260);

    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      previousMobileHeight.current = card.getBoundingClientRect().height;
      finishResize();
    };
  }, [index, merchant, panel, pending, transitioning]);

  useLayoutEffect(() => {
    const previous = document.activeElement;
    return () => {
      const restore = isModal || restoreOnClose.current;
      if (!restore) return;
      requestAnimationFrame(() => {
        if (document.querySelector("dialog[open], [data-tutorial-card]")) return;
        if (previous instanceof HTMLElement && previous.isConnected && previous !== document.body) {
          const closedMenu = previous.closest<HTMLElement>("[inert][id]");
          const destination = closedMenu
            ? document.querySelector<HTMLElement>(`[aria-controls="${CSS.escape(closedMenu.id)}"]`)
            : previous;
          destination?.focus({ preventScroll: true });
        } else if (document.activeElement === document.body) {
          const replay = Array.from(document.querySelectorAll<HTMLElement>("[data-tutorial-replay]:not([inert] *)"))
            .find((button) => button.getClientRects().length > 0 && getComputedStyle(button).visibility === "visible");
          if (replay) replay.focus({ preventScroll: true });
          else {
            const title = document.querySelector<HTMLElement>("main h1");
            if (title && !title.hasAttribute("tabindex")) {
              title.tabIndex = -1;
              title.addEventListener("blur", () => title.removeAttribute("tabindex"), { once: true });
            }
            title?.focus({ preventScroll: true });
          }
        }
      });
    };
  }, [isModal]);

  useEffect(() => {
    if (pending) return;
    const frame = requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [pending, step.id]);

  useEffect(() => {
    function onKey(event: KeyboardEvent): void {
      if (event.key !== "Escape" || document.querySelector("[popover]:popover-open")) return;
      const stepDialog = document.querySelector("dialog.tutorial-step-dialog[open]");
      const otherDialogOpen = Array.from(document.querySelectorAll("dialog[open]"))
        .some((dialog) => dialog !== stepDialog);
      if (otherDialogOpen) return;
      event.preventDefault();
      event.stopPropagation();
      dismiss();
    }
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, []);

  const contents = (
    <>
      {merchant
        ? <MerchantTutorialSpotlight anchor={target} previousAnchorRef={previousMerchantAnchorRef}
            ready={isStepReady} starting={entrySelection.starting} />
        : <TutorialSpotlight targets={targets} modal={isModal} isStepReady={isStepReady}
            initialEntrance={initialEntrance && !entranceVisible} />}
      {pending && (merchant ? !retaining : initialEntrance) && (
        <div className={cn("pointer-events-auto fixed right-4 bottom-4 left-4 z-[61] flex max-w-sm items-center justify-between gap-3 rounded-xl border border-line bg-main p-2 pl-4 shadow-popover sm:left-auto",
          merchant && "motion-safe:animate-[rise-in_250ms_ease-out_both]")}>
          <p role="status" className="text-sm text-muted">Opening {step.section}…</p>
          <Button variant="ghost" size="xs" className="size-11 shrink-0 p-0!" aria-label="Close tutorial" onClick={onSkip}>
            <Icon name="close" className="size-5" />
          </Button>
        </div>
      )}
      <div ref={panel} data-tutorial-card role={isModal ? undefined : "dialog"}
        inert={pending && !retaining}
        aria-labelledby={isModal || (pending && !retaining) ? undefined : titleId}
        aria-describedby={isModal || (pending && !retaining) ? undefined : descriptionId}
        data-merchant-tour-card={merchant || undefined}
        data-positioned={merchant && target !== null ? "true" : undefined}
        data-retaining={retaining || undefined}
        data-step-ready={pending ? "false" : "true"}
        data-tutorial-entering={initialEntrance && isStepReady && !entranceVisible ? "true" : undefined}
        data-transitioning={transitioning && !retaining ? "true" : undefined}
        className={cn("group pointer-events-auto fixed isolate z-[61]",
          merchant
            ? "max-sm:inset-x-3! max-sm:top-auto! max-sm:bottom-3! max-sm:max-h-[60dvh]! max-sm:w-auto!"
            : "max-lg:inset-x-0! max-lg:top-auto! max-lg:bottom-0! max-lg:max-h-[calc(100dvh-1rem)]! max-lg:w-full!",
          !target && (merchant
            ? "sm:right-3 sm:bottom-3 sm:w-96 sm:max-h-[60dvh]"
            : "lg:top-1/2 lg:left-1/2 lg:w-88 lg:-translate-1/2"))}
        onFocus={() => { restoreOnClose.current = true; }}
        onBlur={(event) => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) restoreOnClose.current = false; }}>
        <div className={cn("overflow-y-auto overscroll-contain border shadow-popover [max-height:inherit]",
          merchant
            ? "rounded-2xl border-hairline bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
            : "rounded-t-2xl bg-main p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] lg:rounded-xl")}
          style={merchant ? undefined : { borderColor: "color-mix(in srgb, var(--primary, var(--color-burnt)) 28%, var(--color-line))" }}>
          <div data-tutorial-inner>
            <div className="flex items-center justify-between gap-3">
              <p className="flex items-center gap-2 text-xs font-semibold text-muted">
                {!merchant && <Icon name="sparkles" className="size-4 text-burnt" />}
                {progress}
              </p>
              <Button variant="ghost" size="xs" className="size-9 p-0! text-muted max-md:size-11"
                aria-label="Close tutorial" onClick={onSkip}>
                <Icon name="close" className="size-5" />
              </Button>
            </div>
            <div aria-hidden="true" className="mt-1 flex h-1 gap-1.5">
              {Array.from({ length: total }, (_, i) => (
                <span key={i} data-tutorial-progress-segment className={cn("min-w-0 flex-1 rounded-full", i === index ? "bg-burnt" : i < index ? "bg-burnt/45" : "bg-line")} />
              ))}
            </div>
            <div key={index} data-tutorial-content data-direction={direction}>
              <h2 ref={heading} id={titleId} tabIndex={-1}
                className={cn("mt-3 rounded leading-snug focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
                  merchant ? "font-display text-xl text-ink" : "text-lg font-semibold")}>
                {step.title}
              </h2>
              <p id={descriptionId} className="mt-2 text-sm/5 text-body">{step.description}</p>
            </div>
            {!pending && !isStepReady && <p className="mt-2 text-xs text-muted">This control is unavailable on this screen. You can continue the tour.</p>}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <Button variant="ghost" size="xs" aria-label="Skip tutorial" onClick={onSkip}>Skip</Button>
              <div className="flex gap-2">
                <Button variant="outline" size="xs" disabled={pending || index === 0} onClick={onBack}>Back</Button>
                <Button variant="brand" size="xs" disabled={pending} onClick={onNext}>
                  {last ? "Finish" : "Next"}
                  <Icon name={last ? "check" : "arrow-right"} className="size-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>
        {!merchant && <span aria-hidden="true" className="pointer-events-none absolute left-(--anchor-offset) hidden size-3 -translate-x-1/2 rotate-45 bg-main lg:group-data-[anchor-side=above]:block lg:group-data-[anchor-side=above]:border-r lg:group-data-[anchor-side=above]:border-b lg:group-data-[anchor-side=below]:block lg:group-data-[anchor-side=below]:border-t lg:group-data-[anchor-side=below]:border-l lg:group-data-[anchor-side=right]:block lg:group-data-[anchor-side=right]:border-b lg:group-data-[anchor-side=right]:border-l"
          style={{
            top: "var(--anchor-caret-top)",
            borderColor: "color-mix(in srgb, var(--primary, var(--color-burnt)) 28%, var(--color-line))",
          }} />}
      </div>
      <span id={progressId} className="sr-only" aria-live="polite" aria-atomic="true">{progress}. {step.title}</span>
    </>
  );

  return isModal ? (
    <Modal open unstyled ariaModal onClose={onSkip}
      labelledBy={pending ? progressId : titleId} describedBy={pending ? undefined : descriptionId}
      className="tutorial-step-dialog fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-transparent p-0 text-ink backdrop:bg-transparent! backdrop:backdrop-blur-none!">
      {contents}
    </Modal>
  ) : (
    <>
      {reserveBookingSpace && <div ref={bookingSpacer} aria-hidden="true" className="print:hidden" />}
      <div className="pointer-events-none fixed inset-0 z-[60] text-ink">{contents}</div>
    </>
  );
}
