"use client";

import * as React from "react";
import type { PreviewServiceItem, WebsiteSettingsData } from "./types";
import { createWebsitePreviewSnapshot, websitePreviewMessage } from "./website-preview-session";

export function StorefrontPreviewFrame({
  data,
  slug,
  services = [],
  device,
  showAboutPage = false,
  displayHeight = 460,
  className = "",
}: {
  data: WebsiteSettingsData;
  slug?: string;
  services?: PreviewServiceItem[];
  device: "desktop" | "mobile";
  showAboutPage?: boolean;
  displayHeight?: number;
  className?: string;
}): React.JSX.Element {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const iframeRef = React.useRef<HTMLIFrameElement | null>(null);
  const [containerSize, setContainerSize] = React.useState({ width: 0, height: 0 });

  const virtualWidth = device === "mobile" ? 390 : 1280;

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => setContainerSize({ width: el.clientWidth, height: el.clientHeight });
    const frameId = requestAnimationFrame(measure);
    if (typeof ResizeObserver === "undefined") {
      return () => cancelAnimationFrame(frameId);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      cancelAnimationFrame(frameId);
      observer.disconnect();
    };
  }, [device]);

  const sendSnapshot = React.useCallback(() => {
    const snapshot = createWebsitePreviewSnapshot(data, services, slug, showAboutPage);
    iframeRef.current?.contentWindow?.postMessage({
      type: websitePreviewMessage.snapshot,
      snapshot,
    }, window.location.origin);
  }, [data, services, slug, showAboutPage]);

  React.useEffect(() => {
    function handleReady(event: MessageEvent<unknown>): void {
      if (event.origin === window.location.origin &&
          event.source === iframeRef.current?.contentWindow &&
          event.data === websitePreviewMessage.ready) {
        sendSnapshot();
      }
    }

    window.addEventListener("message", handleReady);
    sendSnapshot();
    return () => window.removeEventListener("message", handleReady);
  }, [sendSnapshot]);

  const fallbackScale = device === "mobile" ? 290 / 390 : 460 / 1280;
  const scale =
    containerSize.width > 0 ? Math.min(1, containerSize.width / virtualWidth) : fallbackScale;
  const viewportHeight = containerSize.height || displayHeight;
  const internalHeight = Math.max(400, Math.ceil(viewportHeight / scale));

  return (
    <div
      ref={containerRef}
      className={`relative w-full overflow-hidden rounded-xl border border-hairline bg-powder transition-all duration-200 ${className}`}
      style={{ height: displayHeight }}
    >
      <iframe
        ref={iframeRef}
        title={showAboutPage ? "About page storefront preview" : "Homepage storefront preview"}
        src="/website-settings/preview?embedded=1"
        onLoad={sendSnapshot}
        tabIndex={-1}
        className="absolute left-0 top-0 block border-0 bg-powder"
        style={{
          width: virtualWidth,
          height: internalHeight,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
        }}
      />
    </div>
  );
}
