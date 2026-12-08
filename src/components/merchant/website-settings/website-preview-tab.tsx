"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { JSX } from "react";
import { ReviewsProvider } from "@/components/reviews/reviews-context";
import { StorefrontLiveReplica } from "./storefront-live-replica";
import { websitePreviewMessage, websitePreviewMessageSchema, websitePreviewSessionKey, websitePreviewSessionSchema } from "./website-preview-session";

import type { WebsitePreviewSnapshot } from "./website-preview-session";

const subscribe = () => () => {};
const serverSnapshot = () => undefined;

function readSnapshot(): string | null {
  try {
    return window.sessionStorage.getItem(websitePreviewSessionKey);
  } catch {
    return null;
  }
}

function parseSnapshot(raw: string | null): ReturnType<typeof websitePreviewSessionSchema.safeParse> | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    return websitePreviewSessionSchema.safeParse(value);
  } catch {
    return null;
  }
}

export function WebsitePreviewTab(): JSX.Element {
  const raw = useSyncExternalStore(subscribe, readSnapshot, serverSnapshot);
  const preview = raw === undefined ? null : parseSnapshot(raw);
  return (
    <>
      <header className="sticky top-0 z-50 border-b border-warn-fg/20 bg-warn-bg px-5 py-3 text-warn-fg">
        <div className="mx-auto flex max-w-6xl flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="text-sm font-semibold">Website preview</h1>
          <p className="text-xs">This is a preview. Customers see the published version.</p>
        </div>
      </header>
      {preview?.success ? (
        <ReviewsProvider>
          <StorefrontLiveReplica {...preview.data} />
        </ReviewsProvider>
      ) : (
        <main className="mx-auto max-w-xl px-5 py-12 text-sm text-muted">
          {raw === undefined ? "Loading preview…" : "Open Preview website from Website settings to see your current draft."}
        </main>
      )}
    </>
  );
}

export function EmbeddedWebsitePreview(): JSX.Element {
  const [snapshot, setSnapshot] = useState<WebsitePreviewSnapshot | null>(null);
  const [invalid, setInvalid] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const isReady = snapshot !== null;

  useEffect(() => {
    const content = contentRef.current;
    if (!content || window.parent === window) return;

    const reportHeight = (): void => {
      window.parent.postMessage({
        type: websitePreviewMessage.size,
        height: content.offsetHeight,
      }, window.location.origin);
    };

    reportHeight();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(reportHeight);
    observer.observe(content);
    return () => observer.disconnect();
  }, [isReady]);

  useEffect(() => {
    const origin = window.location.origin;
    const parent = window.parent;

    function receiveSnapshot(event: MessageEvent<unknown>): void {
      if (event.origin !== origin || event.source !== parent) return;
      const message = websitePreviewMessageSchema.safeParse(event.data);
      setInvalid(!message.success);
      if (message.success) setSnapshot(message.data.snapshot);
    }

    window.addEventListener("message", receiveSnapshot);
    if (parent !== window) parent.postMessage(websitePreviewMessage.ready, origin);
    return () => window.removeEventListener("message", receiveSnapshot);
  }, []);

  if (!snapshot) {
    return (
      <p role="status" className="p-6 text-base text-muted">
        {invalid ? "The draft could not be displayed." : "Loading website preview?"}
      </p>
    );
  }

  return (
    <ReviewsProvider>
      <div ref={contentRef}>
        <StorefrontLiveReplica {...snapshot} embedded />
      </div>
    </ReviewsProvider>
  );
}
