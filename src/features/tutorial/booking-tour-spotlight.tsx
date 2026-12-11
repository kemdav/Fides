"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { JSX, ReactNode } from "react";
import { Icon } from "@/components/admin/icon";
import { Button } from "@/components/ui/button";
import { useTenantBranding } from "@/providers/tenant-branding";

const PAD = 6;
const GAP = 12;
const EDGE = 12;
const WIDTH = 384;
const WAIT_MS = 4000;

type Box = { top: number; left: number; width: number; height: number };
type Layout = { width: number; height: number; box: Box | null; avoid: Box[] };
const right = (box: Box): number => box.left + box.width;
const bottom = (box: Box): number => box.top + box.height;

function findTarget(target: string): HTMLElement | undefined {
  return target.split(",").flatMap((name) =>
    Array.from(document.querySelectorAll<HTMLElement>(`[data-tour="${name.trim()}"]`)),
  ).find((element) => {
    const rect = element.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && getComputedStyle(element).visibility === "visible";
  });
}

function readBox(element: Element): Box {
  const { top, left, width, height } = element.getBoundingClientRect();
  return { top, left, width, height };
}

function useSpotlightLayout(target: string): Layout | null {
  const [layout, setLayout] = useState<Layout | null>(null);
  useEffect(() => {
    let frame = 0;
    let settle = 0;
    let observed: HTMLElement | undefined;
    const resize = new ResizeObserver(schedule);
    const mutations = new MutationObserver(schedule);
    let ready = false;
    let expired = false;
    let viewportWidth = 0;

    function schedule(): void {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    }

    function measure(): void {
      const element = findTarget(target);
      const width = document.documentElement.clientWidth;
      const changed = element !== observed;
      if (changed) {
        if (observed) resize.unobserve(observed);
        observed = element;
        ready = false;
        window.clearTimeout(settle);
        if (element) {
          resize.observe(element);
          settle = window.setTimeout(() => {
            ready = true;
            schedule();
          }, 150);
        }
      }
      if (element && (changed || width !== viewportWidth)) {
        const bounds = element.getBoundingClientRect();
        if (bounds.top < 64 || bounds.bottom > window.innerHeight - 120) {
          element.scrollIntoView({ block: "center", behavior: "instant" });
        }
      }
      viewportWidth = width;

      const next: Layout | null = element && ready ? {
        width: document.documentElement.clientWidth,
        height: window.innerHeight,
        box: readBox(element),
        avoid: target.split(",").flatMap((name) => Array.from(
          document.querySelectorAll(`[data-tour-avoid="${name.trim()}"]`), readBox,
        )),
      } : !element && expired ? {
        width: document.documentElement.clientWidth, height: window.innerHeight, box: null, avoid: [],
      } : null;
      setLayout((previous) => JSON.stringify(previous) === JSON.stringify(next) ? previous : next);
    }

    const giveUp = window.setTimeout(() => { expired = true; schedule(); }, WAIT_MS);
    resize.observe(document.documentElement);
    mutations.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("scroll", schedule, true);
    window.addEventListener("resize", schedule);
    schedule();

    return () => {
      window.clearTimeout(giveUp);
      window.clearTimeout(settle);
      cancelAnimationFrame(frame);
      resize.disconnect();
      mutations.disconnect();
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
    };
  }, [target]);
  return layout;
}

/** returns the regions of a rectangle outside an obstruction */
function exclude(region: Box, obstacle: Box): Box[] {
  if (right(region) <= obstacle.left || region.left >= right(obstacle) ||
      bottom(region) <= obstacle.top || region.top >= bottom(obstacle)) return [region];
  return [
    { ...region, height: obstacle.top - region.top },
    { ...region, top: bottom(obstacle), height: bottom(region) - bottom(obstacle) },
    { ...region, width: obstacle.left - region.left },
    { ...region, left: right(obstacle), width: right(region) - right(obstacle) },
  ].filter(({ width, height }) => width > 0 && height > 0);
}

function popoverStyle({ width, height, box, avoid }: Layout, contentHeight: number): Box {
  const viewport = { top: EDGE, left: EDGE, width: width - 2 * EDGE, height: height - 2 * EDGE };
  const blockers = box ? [box, ...avoid] : [];
  const regions = blockers.reduce((regions, obstacle) => regions.flatMap((region) =>
    exclude(region, {
      top: obstacle.top - GAP, left: obstacle.left - GAP,
      width: obstacle.width + 2 * GAP, height: obstacle.height + 2 * GAP,
    }),
  ), [viewport]);
  const preferredWidth = Math.min(WIDTH, viewport.width);
  const area = (region: Box): number => Math.min(region.width, preferredWidth) * Math.min(region.height, contentHeight);
  const region = regions.find((candidate) => candidate.width >= preferredWidth && candidate.height >= contentHeight)
    ?? regions.filter((candidate) => candidate.width >= Math.min(preferredWidth, 230) && candidate.height >= 96)
      .sort((a, b) => area(b) - area(a))[0]
    ?? viewport;

  const panelWidth = Math.min(preferredWidth, region.width);
  const panelHeight = Math.min(contentHeight, region.height);
  const left = Math.min(Math.max(region.left, box?.left ?? region.left), right(region) - panelWidth);
  const top = Math.min(Math.max(region.top, box?.top ?? bottom(region) - panelHeight), bottom(region) - panelHeight);
  return { top, left, width: panelWidth, height: region.height };
}

const subscribe = (): (() => void) => () => undefined;
const getPortal = (): HTMLElement => document.body;
const getServerPortal = (): null => null;

export function TourSpotlight({ target, titleId, title, progress, onClose, children, footer, closeLabel = "Close Booking Guide" }: {
  target: string;
  closeLabel?: string;
  titleId: string;
  title: string;
  progress: string;
  onClose: () => void;
  children: ReactNode;
  footer: ReactNode;
}): JSX.Element | null {
  const portal = useSyncExternalStore(subscribe, getPortal, getServerPortal);
  const branding = useTenantBranding();
  const layout = useSpotlightLayout(target);
  const panel = useRef<HTMLDivElement>(null);
  const contents = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(240);
  const visible = layout !== null;

  useEffect(() => {
    const content = contents.current;
    if (!content) return;
    const observer = new ResizeObserver(() => setHeight(content.offsetHeight));
    observer.observe(content);
    return () => observer.disconnect();
  }, [portal]);

  useEffect(() => {
    if (visible) panel.current?.focus({ preventScroll: true });
  }, [visible]);

  if (!portal) return null;
  const placement = layout ? popoverStyle(layout, height) : null;
  const box = layout?.box;

  return createPortal(
    <div className="print:hidden" style={branding?.style}
      onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); onClose(); } }}>
      {visible && <div aria-hidden className="fixed inset-0 z-60" />}
      {box ? (
        <div aria-hidden data-tour-spotlight={target} className="pointer-events-none fixed z-60 rounded-xl bg-transparent outline-2 outline-burnt shadow-[0_0_0_9999px_color-mix(in_srgb,var(--color-ink)_55%,transparent)]"
          style={{ top: box.top - PAD, left: box.left - PAD, width: box.width + PAD * 2, height: box.height + PAD * 2 }} />
      ) : visible && (
        <div aria-hidden className="pointer-events-none fixed inset-0 z-60 bg-ink/55" />
      )}
      <div ref={panel} role="dialog" aria-labelledby={titleId} tabIndex={-1}
        style={placement
          ? { top: placement.top, left: placement.left, width: placement.width, maxHeight: placement.height }
          : { visibility: "hidden", width: `min(${WIDTH}px, calc(100vw - ${2 * EDGE}px))` }}
        className="fixed z-61 overflow-y-auto overscroll-contain rounded-2xl border border-hairline bg-white shadow-popover outline-none">
        <div ref={contents} className="p-4">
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
    </div>,
    portal,
  );
}
