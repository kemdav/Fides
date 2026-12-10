"use client";

import { useEffect, useState } from "react";
import { measureTutorialTarget } from "./tutorial-target-geometry";
import type { TutorialStep } from "./types";

export type TutorialSelection = { index: number; destination: string; origin: string; fromInteraction: boolean; starting: boolean };
export type TutorialTargets = { anchor: HTMLElement };
type Resolution = { selection: TutorialSelection; pathname: string; targets: TutorialTargets | null };
type ResolutionView = { current: Resolution | null; previous: Resolution | null };

const retryInterval = 120;
const merchantScrollQuietTime = 64;

function targetIsVisible(element: HTMLElement): boolean {
  const rect = element.getBoundingClientRect();
  return element.isConnected && rect.width > 0 && rect.height > 0 && element.getClientRects().length > 0 &&
    getComputedStyle(element).visibility === "visible" && !element.closest("[hidden], [inert]");
}

function findTarget(name: string): HTMLElement | undefined {
  return Array.from(document.querySelectorAll<HTMLElement>(`[data-tutorial-target="${CSS.escape(name)}"]`))
    .find(targetIsVisible);
}

function findTargets(step: TutorialStep): TutorialTargets | null {
  for (const name of step.targets) {
    const anchor = findTarget(name);
    if (anchor) return { anchor };
  }
  return null;
}

function pageContentReady(): boolean {
  return document.querySelector('main[aria-busy="true"]') === null;
}

export function useTutorialTargets(
  selection: TutorialSelection | null, step: TutorialStep | undefined, pathname: string, merchant = false,
): ResolutionView {
  const [resolution, setResolution] = useState<Resolution | null>(null);

  useEffect(() => {
    if (!selection || !step) return;
    const currentSelection = selection;
    const currentStep = step;
    const arrived = pathname === selection.destination;
    let frame = 0;
    let retryTimer = 0;
    let fallbackTimer = 0;
    let target: HTMLElement | null = null;
    let previousBounds: number[] | null = null;
    let stableFrames = 0;
    let stableSince = 0;
    let resolved = false;
    let resizeObserver: ResizeObserver | null = null;

    function publish(targets: TutorialTargets | null): void {
      resolved = true;
      setResolution((current) => {
        if (current?.selection === currentSelection && current.pathname === pathname) {
          const previous = current.targets;
          if ((!previous && !targets) || (previous && targets && previous.anchor === targets.anchor)) return current;
        }
        return { selection: currentSelection, pathname, targets };
      });
    }

    function invalidate(pending = false): void {
      setResolution((current) => {
        if (pending && current?.pathname === pathname) return null;
        if (current?.selection !== currentSelection || current.pathname !== pathname) return current;
        return current.targets ? { selection: currentSelection, pathname, targets: null } : current;
      });
    }

    function schedule(): void {
      if (!arrived || frame) return;
      frame = requestAnimationFrame(refresh);
    }

    function retry(): void {
      if (retryTimer) return;
      retryTimer = window.setTimeout(() => {
        retryTimer = 0;
        schedule();
      }, retryInterval);
    }

    function scrollIntoView(element: HTMLElement): void {
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const mobile = window.matchMedia(merchant ? "(width < 40rem)" : "(width < 64rem)").matches;
      const panel = document.querySelector<HTMLElement>("[data-tutorial-card]");
      const previousMargin = element.style.getPropertyValue("scroll-margin-bottom");
      const previousTop = element.style.getPropertyValue("scroll-margin-top");
      const tall = element.getBoundingClientRect().height > measureTutorialTarget(element).height;
      if (mobile && panel) element.style.setProperty("scroll-margin-bottom", `${panel.offsetHeight}px`);
      const alignTop = tall || (merchant && mobile);
      if (alignTop) element.style.setProperty("scroll-margin-top", mobile ? (merchant ? "5.5rem" : "5rem") : "6rem");
      element.scrollIntoView({
        block: alignTop ? "start" : "center",
        inline: "nearest",
        behavior: reducedMotion || (merchant && (currentSelection.starting || currentSelection.origin !== currentSelection.destination))
          ? "instant" : "smooth",
      });
      if (mobile) element.style.setProperty("scroll-margin-bottom", previousMargin);
      if (alignTop) element.style.setProperty("scroll-margin-top", previousTop);
    }

    function refresh(now: number): void {
      frame = 0;
      if (!pageContentReady()) {
        if (merchant) {
          window.clearTimeout(fallbackTimer);
          fallbackTimer = 0;
          resolved = false;
        }
        target = null;
        previousBounds = null;
        stableFrames = 0;
        resizeObserver?.disconnect();
        invalidate(merchant);
        retry();
        return;
      }

      if (merchant && !fallbackTimer && !resolved) {
        fallbackTimer = window.setTimeout(() => {
          if (!resolved && pageContentReady()) publish(null);
        }, 3500);
      }
      const targets = findTargets(currentStep);
      if (!targets) {
        target = null;
        previousBounds = null;
        stableFrames = 0;
        resizeObserver?.disconnect();
        invalidate();
        retry();
        return;
      }

      window.clearTimeout(retryTimer);
      retryTimer = 0;
      if (targets.anchor !== target) {
        target = targets.anchor;
        previousBounds = null;
        stableFrames = 0;
        resizeObserver?.disconnect();
        resizeObserver = new ResizeObserver(schedule);
        resizeObserver.observe(target);
        scrollIntoView(target);
      }

      if (!target.isConnected) {
        target = null;
        previousBounds = null;
        stableFrames = 0;
        retry();
        return;
      }
      const rect = target.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        previousBounds = null;
        stableFrames = 0;
        retry();
        return;
      }
      const measuredBounds = [rect.left, rect.top, rect.width, rect.height];
      const settled = previousBounds !== null &&
        measuredBounds.every((value, coordinate) => Math.abs(value - (previousBounds?.[coordinate] ?? value)) < 0.5);
      stableFrames = settled ? stableFrames + 1 : 0;
      if (!settled) stableSince = now;
      previousBounds = measuredBounds;

      // scrollIntoView can take a few frames to start moving the incoming target
      if (stableFrames >= 1 && (!merchant || now - stableSince >= merchantScrollQuietTime)) publish(targets);
      else schedule();
    }

    const observer = new MutationObserver(() => {
      const pageBusy = !pageContentReady();
      if (pageBusy || (target && !targetIsVisible(target))) invalidate(merchant && pageBusy);
      schedule();
    });
    if (arrived) {
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["aria-busy"],
      });
      window.addEventListener("resize", schedule);
      window.addEventListener("scroll", schedule, true);
      schedule();
    }
    if (!merchant) {
      fallbackTimer = window.setTimeout(() => {
        if (!resolved) publish(null);
      }, arrived ? 3500 : 10000);
    }

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule, true);
      window.clearTimeout(retryTimer);
      window.clearTimeout(fallbackTimer);
      if (frame) cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
    };
  }, [merchant, pathname, selection, step]);

  return {
    current: resolution?.selection === selection && resolution.pathname === pathname ? resolution : null,
    previous: resolution,
  };
}
