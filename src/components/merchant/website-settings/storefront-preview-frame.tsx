"use client";

import * as React from "react";
import type { Review } from "@/components/reviews/review-data";
import type { PreviewServiceItem, WebsitePreviewPage, WebsiteSettingsData } from "./types";
import { createWebsitePreviewSnapshot, websitePreviewMessage, websitePreviewSizeSchema } from "./website-preview-session";

export function StorefrontPreviewFrame({
  data,
  slug,
  services = [],
  reviews,
  device,
  page = "home",
  displayHeight = 460,
  fitContent = false,
  className = "",
}: {
  data: WebsiteSettingsData;
  slug?: string;
  services?: PreviewServiceItem[];
  reviews?: Review[];
  device: "desktop" | "mobile";
  page?: WebsitePreviewPage;
  displayHeight?: number;
  fitContent?: boolean;
  className?: string;
}): React.JSX.Element {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const iframeRef = React.useRef<HTMLIFrameElement | null>(null);
  const [containerSize, setContainerSize] = React.useState({ width: 0, height: 0 });
  const [contentHeight, setContentHeight] = React.useState<number | null>(null);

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
    const snapshot = createWebsitePreviewSnapshot(data, services, reviews, slug, page);
    iframeRef.current?.contentWindow?.postMessage({
      type: websitePreviewMessage.snapshot,
      snapshot,
    }, window.location.origin);
  }, [data, services, reviews, slug, page]);

  React.useEffect(() => {
    function handleMessage(event: MessageEvent<unknown>): void {
      if (event.origin !== window.location.origin || event.source !== iframeRef.current?.contentWindow) return;
      if (event.data === websitePreviewMessage.ready) {
        sendSnapshot();
      } else if (fitContent) {
        const size = websitePreviewSizeSchema.safeParse(event.data);
        if (size.success) setContentHeight(size.data.height);
      }
    }

    window.addEventListener("message", handleMessage);
    sendSnapshot();
    return () => window.removeEventListener("message", handleMessage);
  }, [fitContent, sendSnapshot]);

  const fallbackScale = device === "mobile" ? 290 / 390 : 460 / 1280;
  const scale =
    containerSize.width > 0 ? Math.min(1, containerSize.width / virtualWidth) : fallbackScale;
  const idealHeight = fitContent && contentHeight !== null
    ? Math.ceil(contentHeight * scale) + 2
    : displayHeight;
  const viewportHeight = containerSize.height || displayHeight;
  const internalHeight = Math.max(1, Math.ceil(viewportHeight / scale));
  const frameStyle: React.CSSProperties & { "--preview-native-height"?: string; "--preview-stacked-height"?: string } = fitContent
    ? {
        "--preview-native-height": `${idealHeight}px`,
        "--preview-stacked-height": `${Math.min(displayHeight, idealHeight)}px`,
      }
    : { height: displayHeight };

  return (
    <div
      ref={containerRef}
      className={`relative w-full overflow-hidden rounded-xl border border-hairline bg-powder ${fitContent ? "h-(--preview-stacked-height) min-h-0 xl:h-(--preview-native-height)" : "transition-all duration-200"} ${className}`}
      style={frameStyle}
    >
      <iframe
        ref={iframeRef}
        title={`${page === "about" ? "About" : page === "contact" ? "Contact" : "Homepage"} storefront preview`}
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
