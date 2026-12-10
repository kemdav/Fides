"use client";

import { useLayoutEffect, useRef } from "react";
import type { JSX } from "react";
import { cn } from "@/lib/utils";
import { measureTutorialTarget } from "./tutorial-target-geometry";
import type { TutorialTargets } from "./use-tutorial-targets";

type Bounds = {
  left: number;
  top: number;
  right: number;
  bottom: number;
  radii: { topLeft: number; topRight: number; bottomRight: number; bottomLeft: number };
};

const maxSpotlights = 1;
const inset = 6;

function bounds(element: HTMLElement, width: number, height: number): Bounds | null {
  const rect = measureTutorialTarget(element);
  const left = Math.max(4, rect.left - inset);
  const top = Math.max(4, rect.top - inset);
  const right = Math.min(width - 4, rect.right + inset);
  const bottom = Math.min(height - 4, rect.bottom + inset);
  if (right <= left || bottom <= top) return null;

  const style = getComputedStyle(element);
  const radius = (value: string) => {
    const parsed = Number.parseFloat(value);
    return Math.max(0, Number.isFinite(parsed) ? parsed : 0) + inset;
  };
  return {
    left,
    top,
    right,
    bottom,
    radii: {
      topLeft: radius(style.borderTopLeftRadius),
      topRight: radius(style.borderTopRightRadius),
      bottomRight: radius(style.borderBottomRightRadius),
      bottomLeft: radius(style.borderBottomLeftRadius),
    },
  };
}

function overlaps(a: Bounds, b: Bounds): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

function cutout({ left, top, right, bottom, radii }: Bounds): string {
  const limit = Math.min((right - left) / 2, (bottom - top) / 2);
  const topLeft = Math.min(limit, radii.topLeft);
  const topRight = Math.min(limit, radii.topRight);
  const bottomRight = Math.min(limit, radii.bottomRight);
  const bottomLeft = Math.min(limit, radii.bottomLeft);
  return `M${left + topLeft} ${top} H${right - topRight} Q${right} ${top} ${right} ${top + topRight} V${bottom - bottomRight} Q${right} ${bottom} ${right - bottomRight} ${bottom} H${left + bottomLeft} Q${left} ${bottom} ${left} ${bottom - bottomLeft} V${top + topLeft} Q${left} ${top} ${left + topLeft} ${top}Z`;
}

function spotlightPath(width: number, height: number, regions: Bounds[]): string {
  const empty: Bounds = {
    left: -10000,
    top: -10000,
    right: -10000,
    bottom: -10000,
    radii: { topLeft: 0, topRight: 0, bottomRight: 0, bottomLeft: 0 },
  };
  const holes = Array.from({ length: maxSpotlights }, (_, index) => cutout(regions[index] ?? empty));
  return `path(evenodd, "M0 0 H${width} V${height} H0Z ${holes.join(" ")}")`;
}

export function TutorialSpotlight({ targets, modal, isStepReady, initialEntrance, merchant }: {
  targets: TutorialTargets | null;
  modal: boolean;
  isStepReady: boolean;
  initialEntrance: boolean;
  merchant: boolean;
}): JSX.Element {
  const overlay = useRef<HTMLDivElement>(null);
  const dimmer = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const layer = overlay.current;
    const mask = dimmer.current;
    if (!layer || !mask) return;
    const overlayLayer = layer;

    const activeTargets = isStepReady ? targets : null;
    const elements = activeTargets ? [activeTargets.anchor] : [];
    const rings = Array.from(layer.querySelectorAll<HTMLElement>("[data-tutorial-ring]"));

    function position(): void {
      if (!mask || !layer) return;
      const { clientWidth: width, clientHeight: height } = document.documentElement;
      const regions: Bounds[] = [];

      for (let index = 0; index < maxSpotlights; index += 1) {
        const ring = rings[index];
        const element = elements[index];
        if (!ring || !element) {
          if (ring && ring.style.opacity !== "0") ring.style.opacity = "0";
          continue;
        }
        const rect = element.isConnected && (!merchant || element.getClientRects().length > 0)
          ? bounds(element, width, height)
          : null;
        // intersecting holes would darken their overlap with the even-odd fill rule
        if (!rect || regions.some((region) => overlaps(region, rect))) {
          if (ring.style.opacity !== "0") ring.style.opacity = "0";
          continue;
        }
        regions.push(rect);
        const transform = `translate3d(${rect.left}px, ${rect.top}px, 0)`;
        const ringWidth = `${rect.right - rect.left}px`;
        const ringHeight = `${rect.bottom - rect.top}px`;
        const radius = [
          rect.radii.topLeft, rect.radii.topRight, rect.radii.bottomRight, rect.radii.bottomLeft,
        ].map((value) => `${value}px`).join(" ");
        const geometry = `${transform}|${ringWidth}|${ringHeight}|${radius}`;
        if (ring.dataset.geometry !== geometry) {
          const directPosition = ring.dataset.positioned !== "true" || initialEntrance;
          if (directPosition) ring.dataset.tutorialPositioning = "true";
          Object.assign(ring.style, {
            transform, width: ringWidth, height: ringHeight,
            borderRadius: radius,
          });
          ring.dataset.geometry = geometry;
          if (directPosition) {
            ring.dataset.positioned = "true";
            requestAnimationFrame(() => requestAnimationFrame(() => {
              delete ring.dataset.tutorialPositioning;
            }));
          }
        }
        ring.style.scale = initialEntrance && !merchant ? "0.96" : "1";
        if (ring.style.opacity !== "1") {
          ring.style.opacity = "1";
        }
      }

      const path = spotlightPath(width, height, regions);
      if (mask.style.clipPath !== path) mask.style.clipPath = path;
    }

    const { clientWidth: width, clientHeight: height } = document.documentElement;
    if (isStepReady && activeTargets) {
      position();
    } else {
      rings.forEach((ring) => { ring.style.opacity = "0"; });
      mask.style.clipPath = spotlightPath(width, height, []);
    }

    let frame = 0;
    let scrollTimer = 0;
    function track(): void {
      frame = 0;
      position();
      frame = requestAnimationFrame(track);
    }

    function schedulePosition(): void {
      overlayLayer.dataset.tutorialScrolling = "true";
      window.clearTimeout(scrollTimer);
      scrollTimer = window.setTimeout(() => { delete overlayLayer.dataset.tutorialScrolling; }, 100);
      if (frame) return;
      frame = requestAnimationFrame(track);
    }

    const observer = activeTargets ? new ResizeObserver(schedulePosition) : null;
    elements.forEach((element) => observer?.observe(element));
    window.addEventListener("resize", schedulePosition);
    window.addEventListener("scroll", schedulePosition, true);
    frame = requestAnimationFrame(track);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.clearTimeout(scrollTimer);
      delete layer.dataset.tutorialScrolling;
      observer?.disconnect();
      window.removeEventListener("resize", schedulePosition);
      window.removeEventListener("scroll", schedulePosition, true);
    };
  }, [initialEntrance, isStepReady, merchant, targets]);

  return (
    <div ref={overlay} data-tutorial-overlay data-step-ready={isStepReady ? "true" : "false"}
      aria-hidden="true" className={cn("pointer-events-none fixed inset-0 z-[60]", !merchant && "h-[100dvh] w-screen")}>
      <div ref={dimmer} data-tutorial-dimmer className={cn("absolute inset-0 h-full w-full",
        merchant ? "bg-ink/55 transition-none!" : modal ? "bg-ink/55" : "bg-ink/20")} />
      {Array.from({ length: maxSpotlights }, (_, index) => (
        <div key={index} data-tutorial-ring className={cn("absolute rounded-xl",
          merchant ? "outline-2 transition-none!" : "border-2")}
          style={{
            left: "0px",
            top: "0px",
            width: "0px",
            height: "0px",
            opacity: 0,
            scale: initialEntrance ? "0.96" : "1",
            transform: "translate3d(-10000px, -10000px, 0)",
            outlineColor: merchant ? "var(--primary, var(--color-burnt))" : undefined,
            borderColor: merchant ? undefined : "var(--primary, var(--color-burnt))",
            boxShadow: merchant ? undefined : "0 0 0 4px color-mix(in srgb, var(--primary, var(--color-burnt)) 20%, transparent)",
          }} />
      ))}
    </div>
  );
}
