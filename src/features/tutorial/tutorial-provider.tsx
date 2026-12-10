"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { JSX, ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { TutorialCard } from "./tutorial-card";
import { TutorialCompletion } from "./tutorial-completion";
import { TutorialWelcome } from "./tutorial-welcome";
import { useTutorialTargets } from "./use-tutorial-targets";
import type { TutorialSelection } from "./use-tutorial-targets";
import type { TutorialProgress, TutorialStep, TutorialWelcomeCopy } from "./types";

type TutorialControls = { replay: (trigger: HTMLElement) => void };
const TutorialContext = createContext<TutorialControls | null>(null);

export const MERCHANT_TUTORIAL_HANDOFF_KEY = "fides:tutorial:merchant_dashboard:handoff";

export function useTutorial(): TutorialControls | null {
  return useContext(TutorialContext);
}

function readProgress(key: string): TutorialProgress | null {
  try {
    const progress = window.localStorage.getItem(key);
    return progress === "completed" || progress === "dismissed" ? progress : null;
  } catch {
    return null;
  }
}

function writeProgress(key: string, progress: TutorialProgress | null): void {
  try {
    if (progress === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, progress);
  } catch {
    // the current tour can still run when the browser blocks storage
  }
}

export function TutorialProvider({ surface, workspace, steps, welcome, completionDescription, children, autoStart = true, modal = true, enabled = true }: {
  surface: string;
  workspace: string;
  steps: readonly TutorialStep[];
  welcome: TutorialWelcomeCopy;
  completionDescription?: string;
  children: ReactNode;
  autoStart?: boolean;
  modal?: boolean;
  enabled?: boolean;
}): JSX.Element {
  const pathname = usePathname();
  const router = useRouter();
  const key = `fides:tutorial:${surface}:${workspace}`;
  const [selection, setSelection] = useState<TutorialSelection | null>(null);
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const [completionOpen, setCompletionOpen] = useState(false);
  const [completionReturnFocus, setCompletionReturnFocus] = useState<HTMLElement | null>(null);
  const [direction, setDirection] = useState<"forward" | "backward">("forward");
  const [focusReturn, setFocusReturn] = useState<HTMLElement | null>(null);
  const checked = useRef(false);
  const arrived = useRef<TutorialSelection | null>(null);
  const [handoffChecked, setHandoffChecked] = useState(surface !== "merchant_dashboard");
  const [hasMerchantHandoff, setHasMerchantHandoff] = useState(false);
  const step = selection && enabled ? steps[selection.index] : undefined;
  const targetResolution = useTutorialTargets(selection, step, pathname);
  const resolution = targetResolution.current;
  const previousTargets = selection?.destination === pathname && targetResolution.previous?.pathname === pathname
    ? targetResolution.previous.targets
    : null;
  const targets = resolution?.targets ?? null;
  const anchorFallback = resolution === null ? previousTargets?.anchor ?? null : null;
  const isStepReady = Boolean(
    selection && pathname === selection.destination &&
    resolution?.selection === selection && resolution.pathname === pathname && resolution.targets,
  );
  const initialEntrance = Boolean(selection && (selection.index === 0 || selection.origin !== selection.destination));

  const activeIndex = selection?.index;
  const move = useCallback((index: number, linkHref?: string, fromInteraction = false) => {
    const next = steps[index];
    if (!next) return;
    setDirection(activeIndex !== undefined && index < activeIndex ? "backward" : "forward");
    const href = linkHref ?? next.href;
    const url = href ? new URL(href, window.location.origin) : null;
    if (url && url.origin !== window.location.origin) return;
    const destination = url?.pathname ?? pathname;
    setSelection({ index, destination, origin: pathname, fromInteraction });
    if (url && destination !== pathname && !linkHref) {
      router.push(`${destination}${url.search}${url.hash}`, { scroll: false });
    }
  }, [activeIndex, pathname, router, steps]);

  useEffect(() => {
    if (!step?.interactive || !selection || !isStepReady || !resolution?.targets) return;
    const nextIndex = selection.index + 1;
    const next = steps[nextIndex];
    if (!next) return;
    const anchor = resolution.targets.anchor;
    function advance(event: MouseEvent): void {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !(event.target instanceof Element)) return;
      const trigger = event.target.closest<HTMLElement>("[data-tutorial-advance]");
      if (step?.advanceOn && (trigger?.dataset.tutorialAdvance !== step.advanceOn || !anchor.contains(trigger))) return;
      if (event.target.closest(":disabled, [aria-disabled='true']")) return;
      const link = event.target.closest<HTMLAnchorElement>("a[href]");
      if (link) {
        if (link.hasAttribute("download") || (link.target && link.target !== "_self") || !next?.href) return;
        const nextUrl = new URL(next.href, window.location.origin);
        const linkUrl = new URL(link.href, window.location.origin);
        if (linkUrl.origin === window.location.origin && linkUrl.pathname === nextUrl.pathname) {
          move(nextIndex, linkUrl.href, true);
        }
        return;
      }
      move(nextIndex, undefined, true);
    }
    anchor.addEventListener("click", advance, true);
    return () => anchor.removeEventListener("click", advance, true);
  }, [isStepReady, move, resolution, selection, step, steps]);

  const available = enabled && steps.length > 0;
  const merchantDashboardPath = `/${encodeURIComponent(workspace)}/dashboard`;

  useEffect(() => {
    if (surface !== "merchant_dashboard") return;
    const frame = requestAnimationFrame(() => {
      let hasHandoff = false;
      try {
        hasHandoff = window.sessionStorage.getItem(MERCHANT_TUTORIAL_HANDOFF_KEY) === workspace;
      } catch {
        // auto-start remains available if browser storage is blocked
      }
      setHasMerchantHandoff(hasHandoff);
      setHandoffChecked(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [surface, workspace]);

  useEffect(() => {
    const waitingForMerchantHandoff =
      surface === "merchant_dashboard" &&
      hasMerchantHandoff &&
      pathname !== merchantDashboardPath;
    if (!available || !autoStart || !handoffChecked || waitingForMerchantHandoff || checked.current) return;
    const frame = requestAnimationFrame(() => {
      if (checked.current) return;
      checked.current = true;
      if (surface === "merchant_dashboard" && hasMerchantHandoff) {
        try {
          window.sessionStorage.removeItem(MERCHANT_TUTORIAL_HANDOFF_KEY);
        } catch {
          // stale handoff flags cannot block the tutorial
        }
      }
      const progress = readProgress(key);
      if (!progress) setWelcomeOpen(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [autoStart, available, handoffChecked, hasMerchantHandoff, key, merchantDashboardPath, pathname, surface]);

  useEffect(() => {
    if (!selection) return;
    if (enabled && pathname === selection.destination) arrived.current = selection;
    if (!enabled || (pathname !== selection.destination && (arrived.current === selection || pathname !== selection.origin))) {
      const frame = requestAnimationFrame(() => setSelection((current) => current === selection ? null : current));
      return () => cancelAnimationFrame(frame);
    }
    return undefined;
  }, [enabled, pathname, selection]);

  useEffect(() => {
    function onStorage(event: StorageEvent): void {
      if (event.key !== key) return;
      const finished = event.newValue === "completed" || event.newValue === "dismissed";
      if (finished) {
        setSelection(null);
        setWelcomeOpen(false);
        setCompletionOpen(false);
      }
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [key]);

  function replay(trigger: HTMLElement): void {
    checked.current = true;
    setFocusReturn(trigger);
    writeProgress(key, null);
    setSelection(null);
    setWelcomeOpen(true);
    setCompletionOpen(false);
  }

  function start(): void {
    setFocusReturn(null);
    setWelcomeOpen(false);
    setCompletionOpen(false);
    move(0);
  }

  function dismissWelcome(): void {
    writeProgress(key, "dismissed");
    setWelcomeOpen(false);
  }

  function dismiss(): void {
    writeProgress(key, "dismissed");
    setSelection(null);
    setWelcomeOpen(false);
    setCompletionOpen(false);
  }

  function complete(): void {
    const activeElement = document.activeElement;
    setCompletionReturnFocus(activeElement instanceof HTMLElement ? activeElement : null);
    setSelection(null);
    setWelcomeOpen(false);
    setCompletionOpen(true);
  }

  function closeCompletion(): void {
    writeProgress(key, "completed");
    setSelection(null);
    setCompletionOpen(false);
    const returnPath = surface === "customer-dashboard"
      ? `/${encodeURIComponent(workspace)}/customer/dashboard`
      : surface === "merchant_dashboard"
        ? `/${encodeURIComponent(workspace)}/dashboard`
        : null;
    if (returnPath && pathname !== returnPath) router.push(returnPath, { scroll: true });
  }

  return (
    <TutorialContext.Provider value={available ? { replay } : null}>
      {children}
      {welcomeOpen && available && (
        <TutorialWelcome
          copy={welcome}
          returnFocus={focusReturn}
          onStart={start}
          onDismiss={dismissWelcome}
        />
      )}
      {completionOpen && available && (
        <TutorialCompletion returnFocus={completionReturnFocus} description={completionDescription} onClose={closeCompletion} />
      )}
      {!welcomeOpen && selection && step && (
        <TutorialCard step={step} targets={targets} anchorFallback={anchorFallback} index={selection.index} total={steps.length}
          direction={direction}
          isStepReady={isStepReady}
          initialEntrance={initialEntrance}
          entrySelection={selection}
          pending={resolution === null}
          transitioning={resolution === null}
          modal={modal && !selection.fromInteraction}
          onBack={() => move(selection.index - 1)}
          onNext={() => selection.index + 1 === steps.length ? complete() : move(selection.index + 1)}
          onSkip={dismiss} />
      )}
    </TutorialContext.Provider>
  );
}
