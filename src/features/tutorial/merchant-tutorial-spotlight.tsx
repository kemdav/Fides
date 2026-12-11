"use client";

import { useLayoutEffect, useRef } from "react";
import type { JSX, RefObject } from "react";
import { measureTutorialTarget } from "./tutorial-target-geometry";

const padding = 6;
const viewportEdge = 4;
const settleTime = 450;

type SpotlightBounds = { left: number; top: number; width: number; height: number };

function viewportBounds(anchor: HTMLElement | null): SpotlightBounds | null {
  if (!anchor?.isConnected || getComputedStyle(anchor).visibility !== "visible") return null;
  const rect = measureTutorialTarget(anchor);
  const { clientWidth, clientHeight } = document.documentElement;
  const left = Math.max(viewportEdge, rect.left - padding);
  const top = Math.max(viewportEdge, rect.top - padding);
  const width = Math.min(clientWidth - viewportEdge, rect.right + padding) - left;
  const height = Math.min(clientHeight - viewportEdge, rect.bottom + padding) - top;
  return rect.width > 0 && rect.height > 0 && width > 0 && height > 0 ? { left, top, width, height } : null;
}

function setBounds(outline: HTMLElement, { left, top, width, height }: SpotlightBounds): void {
  Object.assign(outline.style, {
    transform: `translate3d(${left}px, ${top}px, 0)`,
    width: `${width}px`,
    height: `${height}px`,
  });
}

export function MerchantTutorialSpotlight({ anchor, previousAnchorRef, ready, starting }: {
  anchor: HTMLElement | null;
  previousAnchorRef: RefObject<HTMLElement | null>;
  ready: boolean;
  starting: boolean;
}): JSX.Element {
  const dimmer = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const frame = ring.current;
    const backdrop = dimmer.current;
    if (!frame || !backdrop) return;
    const outline = frame;
    const shade = backdrop;
    const outgoing = previousAnchorRef.current;
    previousAnchorRef.current = anchor;
    let glide = Boolean(anchor && outgoing && outgoing !== anchor);
    if (glide && outline.hidden) {
      // switching to or from the native dialog remounts the frame
      const bounds = viewportBounds(outgoing);
      if (bounds) {
        setBounds(outline, bounds);
        outline.hidden = false;
        void outline.offsetWidth;
      } else {
        glide = false;
      }
    }

    function position(): void {
      const bounds = viewportBounds(anchor);
      if (!bounds) {
        glide = false;
        delete outline.dataset.gliding;
        outline.hidden = true;
        outline.style.opacity = "0";
        shade.hidden = false;
        return;
      }

      if (glide) outline.dataset.gliding = "true";
      setBounds(outline, bounds);
      outline.style.opacity = "1";
      outline.hidden = false;
      shade.hidden = true;
    }

    position();
    if (!anchor) return;

    let animationFrame = 0;
    function followPage(): void {
      glide = false;
      delete outline.dataset.gliding;
      if (animationFrame) return;
      animationFrame = requestAnimationFrame(() => {
        animationFrame = 0;
        position();
      });
    }

    const settle = window.setTimeout(() => {
      glide = false;
      delete outline.dataset.gliding;
    }, settleTime);
    const observer = new ResizeObserver(() => {
      // the initial resize notification must not interrupt the step glide
      position();
    });
    observer.observe(anchor);
    window.addEventListener("scroll", followPage, true);
    window.addEventListener("resize", followPage);
    return () => {
      window.clearTimeout(settle);
      cancelAnimationFrame(animationFrame);
      observer.disconnect();
      window.removeEventListener("scroll", followPage, true);
      window.removeEventListener("resize", followPage);
      delete outline.dataset.gliding;
    };
  }, [anchor, previousAnchorRef]);

  return (
    <div data-tutorial-overlay data-merchant-tour data-step-ready={ready ? "true" : "false"}
      data-starting={starting || undefined}
      className="pointer-events-none fixed inset-0 z-[60] print:hidden" aria-hidden="true">
      <div ref={dimmer} data-tutorial-dimmer className="absolute inset-0 bg-ink/55" />
      <div ref={ring} data-tutorial-ring hidden
        className="absolute top-0 left-0 rounded-xl outline-2 shadow-[0_0_0_9999px_color-mix(in_srgb,var(--color-ink)_55%,transparent)]"
        style={{ outlineColor: "var(--primary, var(--color-burnt))" }} />
    </div>
  );
}
