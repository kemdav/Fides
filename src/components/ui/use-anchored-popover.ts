import { useLayoutEffect, useRef } from "react";
import type { RefObject } from "react";

const edge = 8;

export function useAnchoredPopover<T extends HTMLElement>(
  open: boolean,
  triggerRef: RefObject<HTMLElement | null>,
  { width, maxHeight, preferAbove = false, fitContent = false, gap = 6, pointer = false, animatePosition = false, positionImmediately = false, smartPlacement = false, measureTrigger, desktopMinWidth = 1024, fallbackToBottom = false }: {
    width?: number;
    maxHeight: number;
    preferAbove?: boolean;
    fitContent?: boolean;
    gap?: number;
    pointer?: boolean;
    animatePosition?: boolean;
    positionImmediately?: boolean;
    smartPlacement?: boolean;
    measureTrigger?: (trigger: HTMLElement) => DOMRect;
    desktopMinWidth?: number;
    fallbackToBottom?: boolean;
  },
): RefObject<T | null> {
  const panelRef = useRef<T>(null);

  useLayoutEffect(() => {
    const trigger = triggerRef.current;
    const panel = panelRef.current;
    if (!panel) return;
    if (!open || !trigger) {
      if (animatePosition) {
        ["left", "width", "max-height", "top", "bottom", "transform", "--anchor-offset", "--anchor-caret-top"]
          .forEach((property) => panel.style.removeProperty(property));
        delete panel.dataset.anchorSide;
        delete panel.dataset.anchorPositioning;
      }
      return;
    }
    const initialStyle = panel.getAttribute("style");
    const initialScrolling = panel.getAttribute("data-anchor-scrolling");
    let lastDesktopTransform = panel.style.transform;
    let scrollFrame = 0;
    let scrollTimer = 0;

    function position() {
      if (!panel) return;
      const viewport = document.documentElement;
      const atDesktopWidth = (desktopMinWidth === 1024 ? viewport.clientWidth : window.innerWidth) >= desktopMinWidth;
      if (!trigger?.isConnected) {
        if (animatePosition && !atDesktopWidth && panel.style.transform !== "none") {
          lastDesktopTransform = panel.style.transform;
          panel.style.transform = "none";
        } else if (animatePosition && atDesktopWidth && panel.style.transform === "none" && lastDesktopTransform) {
          panel.style.transform = lastDesktopTransform;
        }
        return;
      }
      const rect = measureTrigger?.(trigger) ?? trigger.getBoundingClientRect();
      const panelWidth = Math.min(width ?? rect.width, viewport.clientWidth - edge * 2);
      const useSmartPlacement = smartPlacement && pointer && atDesktopWidth;
      const heading = useSmartPlacement
        ? Array.from(document.querySelectorAll<HTMLElement>("main h1"))
          .find((element) => element.getClientRects().length > 0 && getComputedStyle(element).visibility === "visible")
        : undefined;
      const headingBottom = heading?.getBoundingClientRect().bottom ?? edge;
      const stickyHeaderBottom = useSmartPlacement
        ? Array.from(document.querySelectorAll<HTMLElement>("header, [role='banner']")).reduce((bottom, header) => {
          const style = getComputedStyle(header);
          const headerRect = header.getBoundingClientRect();
          return (style.position === "fixed" || style.position === "sticky") && headerRect.top <= edge && headerRect.bottom > 0
            ? Math.max(bottom, headerRect.bottom)
            : bottom;
        }, edge)
        : edge;
      const safeTop = useSmartPlacement ? Math.max(edge, headingBottom + gap, stickyHeaderBottom + gap) : edge;
      const below = viewport.clientHeight - rect.bottom - gap - edge;
      const above = rect.top - gap - safeTop;
      const left = Math.max(edge, Math.min(rect.left, viewport.clientWidth - panelWidth - edge));
      panel.style.width = `${panelWidth}px`;
      const viewportLimit = Math.min(maxHeight, viewport.clientHeight - safeTop - edge);
      const firstChild = panel.firstElementChild;
      const content = fallbackToBottom && firstChild instanceof HTMLElement ? firstChild : panel;
      const contentHeight = fitContent ? Math.min(viewportLimit, content.scrollHeight + content.offsetHeight - content.clientHeight) : viewportLimit;
      const right = viewport.clientWidth - rect.right - gap - edge;
      if (fallbackToBottom && atDesktopWidth &&
        right < panelWidth && Math.max(above, below) < contentHeight) {
        const height = Math.min(viewport.clientHeight * 0.6, content.scrollHeight + content.offsetHeight - content.clientHeight);
        lastDesktopTransform = `translate3d(${viewport.clientWidth - edge - panelWidth}px, ${viewport.clientHeight - edge - height}px, 0)`;
        Object.assign(panel.style, {
          left: "0px", top: "0px", bottom: "auto",
          maxHeight: "60dvh", transform: lastDesktopTransform,
        });
        delete panel.dataset.anchorSide;
        return;
      }
      const placement = useSmartPlacement
        ? right >= panelWidth ? "right"
          : below >= contentHeight ? "below"
            : above >= contentHeight ? "above"
              : below >= above ? "below" : "above"
        : null;
      const opensAbove = placement ? placement === "above"
        : preferAbove ? above >= contentHeight || above > below : below < contentHeight && above > below;
      const available = placement === "right" ? viewportLimit : opensAbove ? above : below;
      const shiftIntoView = fitContent && available < contentHeight;
      const idealTop = placement === "right"
        ? rect.top + rect.height / 2 - contentHeight / 2
        : opensAbove ? rect.top - gap - contentHeight : rect.bottom + gap;
      const fittedTop = Math.max(safeTop, Math.min(idealTop, viewport.clientHeight - edge - contentHeight));
      const maxPanelHeight = Math.max(0, fitContent
        ? Math.min(viewportLimit, placement === "right" ? viewportLimit : available)
        : Math.min(viewportLimit, available));
      const animatedHeight = Math.min(contentHeight, maxPanelHeight);
      const animatedTop = placement === "right"
        ? Math.max(safeTop, Math.min(rect.top + rect.height / 2 - animatedHeight / 2, viewport.clientHeight - edge - animatedHeight))
        : shiftIntoView && !useSmartPlacement
          ? Math.max(safeTop, Math.min(rect.top - gap - animatedHeight, viewport.clientHeight - edge - animatedHeight))
          : opensAbove
            ? Math.max(safeTop, rect.top - gap - animatedHeight)
            : Math.max(safeTop, rect.bottom + gap);
      const panelLeft = placement === "right"
        ? Math.min(rect.right + gap, viewport.clientWidth - panelWidth - edge)
        : left;
      const transformPosition = animatePosition && atDesktopWidth;
      Object.assign(panel.style, {
        left: transformPosition ? "0px" : `${panelLeft}px`,
        maxHeight: `${maxPanelHeight}px`,
        top: transformPosition ? "0px" : animatePosition
          ? "auto"
          : shiftIntoView ? `${fittedTop}px` : opensAbove ? "auto" : `${Math.max(edge, rect.bottom + gap)}px`,
        bottom: transformPosition || animatePosition
          ? "auto"
          : opensAbove && !shiftIntoView ? `${Math.max(edge, viewport.clientHeight - rect.top + gap)}px` : "auto",
      });
      if (animatePosition) {
        if (transformPosition) {
          if (positionImmediately) {
            panel.dataset.anchorPositioning = "true";
            requestAnimationFrame(() => requestAnimationFrame(() => {
              delete panel.dataset.anchorPositioning;
            }));
          }
          lastDesktopTransform = `translate3d(${panelLeft}px, ${animatedTop}px, 0)`;
          panel.style.transform = lastDesktopTransform;
        } else {
          lastDesktopTransform = panel.style.transform !== "none" ? panel.style.transform : lastDesktopTransform;
          panel.style.transform = "none";
        }
      }
      if (pointer) {
        const center = rect.left + rect.width / 2 - panelLeft;
        const anchorSide = placement ?? (shiftIntoView ? "" : opensAbove ? "above" : "below");
        panel.dataset.anchorSide = anchorSide;
        panel.style.setProperty("--anchor-offset", anchorSide === "right"
          ? "-6px"
          : `${Math.max(16, Math.min(center, panelWidth - 16))}px`);
        panel.style.setProperty("--anchor-caret-top", anchorSide === "above"
          ? "calc(100% - 6px)"
          : anchorSide === "right"
            ? `${Math.max(0, Math.min(rect.top + rect.height / 2 - animatedTop - 6, animatedHeight - 12))}px`
            : "-6px");
      }
    }

    function onScroll(): void {
      if (!animatePosition || !panel) {
        position();
        return;
      }
      panel.dataset.anchorScrolling = "true";
      window.clearTimeout(scrollTimer);
      scrollTimer = window.setTimeout(() => { delete panel.dataset.anchorScrolling; }, 100);
      if (scrollFrame) return;
      scrollFrame = requestAnimationFrame(() => {
        scrollFrame = 0;
        position();
      });
    }

    if (panel.hasAttribute("popover")) panel.showPopover?.();
    position();
    const observer = fitContent ? new ResizeObserver(position) : undefined;
    observer?.observe(panel);
    if (pointer) observer?.observe(trigger);
    window.addEventListener("resize", position);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      if (scrollFrame) cancelAnimationFrame(scrollFrame);
      window.clearTimeout(scrollTimer);
      if (panel.hasAttribute("popover")) panel.hidePopover?.();
      if (pointer) {
        delete panel.dataset.anchorSide;
        if (!animatePosition) {
          if (initialStyle === null) panel.removeAttribute("style");
          else panel.setAttribute("style", initialStyle);
        }
      }
      if (initialScrolling === null) delete panel.dataset.anchorScrolling;
      else panel.setAttribute("data-anchor-scrolling", initialScrolling);
      observer?.disconnect();
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open, triggerRef, width, maxHeight, preferAbove, fitContent, gap, pointer, animatePosition, positionImmediately, smartPlacement, measureTrigger, desktopMinWidth, fallbackToBottom]);

  return panelRef;
}
