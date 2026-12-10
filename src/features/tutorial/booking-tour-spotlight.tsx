"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { JSX, ReactNode } from "react";
import { Icon } from "@/components/admin/icon";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const PAD = 6;
const GAP = 12;
const EDGE = 12;
const WIDTH = 384;
const WAIT_MS = 4000;
const SETTLE_MS = 450;

type Box = { top: number; left: number; width: number; height: number };

/** the first visible match. `target` may list alternatives, so a phone can point at something else than a desktop */
function findTarget(target: string): HTMLElement | null {
  for (const name of target.split(",")) {
    for (const element of document.querySelectorAll<HTMLElement>(`[data-tour="${name.trim()}"]`)) {
      const rect = element.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) return element;
    }
  }
  return null;
}

/** the real element a step points at. waits for the page to draw it, and gives up quietly so the guide never gets stuck */
function useTargetBox(target: string): { box: Box | null; missing: boolean; settling: boolean } {
  // the last box stays while the next target is found, so the highlight glides from one step to the next
  const [box, setBox] = useState<Box | null>(null);
  const [missing, setMissing] = useState(false);
  const [settling, setSettling] = useState(false);

  useEffect(() => {
    let element: HTMLElement | null = null;
    let frame = 0;
    let observer: ResizeObserver | undefined;
    let settle = 0;
    const measure = (): void => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!element) return;
        const rect = element.getBoundingClientRect();
        setBox({ top: rect.top, left: rect.left, width: rect.width, height: rect.height });
      });
    };
    const attach = (found: HTMLElement): void => {
      element = found;
      // phones keep the sheet at the bottom, so the target goes near the top
      const narrow = window.innerWidth < 640;
      found.scrollIntoView({ block: narrow ? "start" : "center", behavior: "auto" });
      if (narrow) window.scrollBy(0, -88);
      setMissing(false);
      // glide to the new spot, then follow the page exactly while it scrolls
      setSettling(true);
      settle = window.setTimeout(() => setSettling(false), SETTLE_MS);
      measure();
      observer = new ResizeObserver(measure);
      observer.observe(found);
      window.addEventListener("scroll", measure, true);
      window.addEventListener("resize", measure);
    };

    const now = findTarget(target);
    let poll = 0;
    let giveUp = 0;
    if (now) attach(now);
    else {
      poll = window.setInterval(() => {
        const found = findTarget(target);
        if (found) {
          window.clearInterval(poll);
          window.clearTimeout(giveUp);
          attach(found);
        }
      }, 120);
      giveUp = window.setTimeout(() => { window.clearInterval(poll); setMissing(true); }, WAIT_MS);
    }
    return () => {
      window.clearInterval(poll);
      window.clearTimeout(giveUp);
      window.clearTimeout(settle);
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("scroll", measure, true);
      window.removeEventListener("resize", measure);
      setMissing(false);
    };
  }, [target]);

  return { box, missing, settling };
}

type Place = { top: number; left: number } | "sheet";

/** beside the target when there is room, otherwise a sheet at the bottom */
function place(box: Box | null, height: number): Place {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (!box || vw < 640) return "sheet";
  const left = Math.min(Math.max(EDGE, box.left), vw - WIDTH - EDGE);
  const below = box.top + box.height + PAD + GAP;
  const above = box.top - PAD - GAP - height;
  if (below + height <= vh - EDGE) return { top: below, left };
  if (above >= EDGE) return { top: above, left };
  const right = box.left + box.width + PAD + GAP;
  if (right + WIDTH <= vw - EDGE) return { top: Math.min(Math.max(EDGE, box.top), vh - height - EDGE), left: right };
  return "sheet";
}

export function TourSpotlight({ target, titleId, title, progress, onClose, children, footer, closeLabel = "Close Booking Guide" }: {
  target: string;
  closeLabel?: string;
  titleId: string;
  title: string;
  progress: string;
  onClose: () => void;
  children: ReactNode;
  footer: ReactNode;
}): JSX.Element {
  const { box, missing, settling } = useTargetBox(target);
  const panel = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(240);
  const [, redraw] = useState(0);

  useLayoutEffect(() => {
    const element = panel.current;
    if (!element) return;
    const update = (): void => setHeight(element.offsetHeight);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    const onResize = (): void => redraw((count) => count + 1);
    window.addEventListener("resize", onResize);
    return () => { observer.disconnect(); window.removeEventListener("resize", onResize); };
  }, []);

  useEffect(() => { panel.current?.focus({ preventScroll: true }); }, [target]);

  const placement = typeof window === "undefined" ? "sheet" : place(box, height);
  const style = placement === "sheet" ? undefined : { top: placement.top, left: placement.left, width: WIDTH };

  return (
    <div className="print:hidden"
      onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); onClose(); } }}>
      {/* stops clicks reaching the page while the guide points at it */}
      <div aria-hidden className="fixed inset-0 z-60" />
      {box && !missing ? (
        <div aria-hidden className={`pointer-events-none fixed z-60 rounded-xl outline-2 outline-burnt shadow-[0_0_0_9999px_color-mix(in_srgb,var(--color-ink)_55%,transparent)] ${settling ? "motion-safe:transition-[top,left,width,height] motion-safe:duration-300 motion-safe:ease-out" : ""}`}
          style={{ top: box.top - PAD, left: box.left - PAD, width: box.width + PAD * 2, height: box.height + PAD * 2 }} />
      ) : (
        <div aria-hidden className="pointer-events-none fixed inset-0 z-60 bg-ink/55 motion-safe:animate-[rise-in_250ms_ease-out_both]" />
      )}
      <div ref={panel} role="dialog" aria-labelledby={titleId} tabIndex={-1} style={style}
        className={placement === "sheet" || missing
          ? "fixed inset-x-3 bottom-3 z-61 max-h-[60dvh] overflow-y-auto overscroll-contain rounded-2xl border border-hairline bg-white p-4 shadow-popover outline-none sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-96"
          : cn("fixed z-61 max-h-[calc(100dvh-1.5rem)] overflow-y-auto overscroll-contain rounded-2xl border border-hairline bg-white p-4 shadow-popover outline-none",
            settling && "motion-safe:transition-[top,left] motion-safe:duration-300 motion-safe:ease-out")}>
        <div className="flex items-start justify-between gap-3">
          <div role="status" aria-atomic="true" key={title} className="min-w-0 motion-safe:animate-[rise-in_250ms_ease-out_both]">
            <p className="text-xs font-semibold text-muted">{progress}</p>
            <h2 id={titleId} className="font-display text-xl text-ink">{title}</h2>
          </div>
          <Button variant="ghost" size="sm" className="size-9 shrink-0 p-0!" aria-label={closeLabel} onClick={onClose}>
            <Icon name="close" className="size-4" />
          </Button>
        </div>
        <div key={title} className="mt-2 space-y-3 motion-safe:animate-[rise-in_250ms_ease-out_both]">{children}</div>
        <div className="mt-4 flex flex-wrap items-center gap-1.5">{footer}</div>
      </div>
    </div>
  );
}
