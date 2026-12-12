"use client";

import * as React from "react";
import type { Review } from "@/components/reviews/review-data";
import { Icon } from "@/components/admin/icon";
import { storefrontUrl, useStorefrontOrigin } from "@/lib/tenant/use-storefront-origin";
import { Modal } from "@/components/ui/modal";
import { StorefrontPreviewFrame } from "./storefront-preview-frame";
import type { PreviewServiceItem, WebsitePreviewPage, WebsiteSettingsData } from "./types";

interface LivePreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: WebsiteSettingsData;
  slug?: string;
  services?: PreviewServiceItem[];
  reviews?: Review[];
  page?: WebsitePreviewPage;
}

export function LivePreviewModal({
  isOpen,
  onClose,
  data,
  slug,
  services = [],
  reviews,
  page = "home",
}: LivePreviewModalProps) {
  const origin = useStorefrontOrigin();
  const [device, setDevice] = React.useState<"desktop" | "mobile">("desktop");

  if (!isOpen) return null;

  return (
    <Modal
      open
      onClose={onClose}
      unstyled
      labelledBy="live-preview-title"
      className="relative flex max-h-[92dvh] w-[calc(100%-1rem)] max-w-6xl flex-col overflow-hidden rounded-2xl border border-outline bg-white shadow-2xl"
    >
      <h2 id="live-preview-title" className="sr-only">Website Preview</h2>
      <div className="flex min-h-0 flex-1 flex-col">
        {/* Preview header bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-ink px-4 py-3 text-white select-none sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="hidden gap-1.5 sm:flex">
              <span className="h-2.5 w-2.5 rounded-full bg-body" />
              <span className="h-2.5 w-2.5 rounded-full bg-body" />
              <span className="h-2.5 w-2.5 rounded-full bg-body" />
            </span>
            <div className="flex min-w-0 items-center gap-1.5 rounded-md bg-white/10 px-3 py-1 font-mono text-xs text-outline">
              <span className="h-2 w-2 shrink-0 rounded-full bg-success" />
              <span className="truncate">{storefrontUrl(origin, data.subdomain)}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-lg border border-white/15 bg-white/10 p-0.5 text-outline">
              {(["desktop", "mobile"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setDevice(mode)}
                  className={`rounded p-1.5 transition-colors ${
                    device === mode ? "bg-white text-ink" : "hover:text-white"
                  }`}
                  aria-label={`${mode} preview`}
                >
                  <Icon
                    name={mode === "desktop" ? "monitor" : "smartphone"}
                    className="size-3.5"
                  />
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-outline transition hover:bg-white/10 hover:text-white"
            >
              <span>Close preview</span>
              <Icon name="close" className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Live storefront replica viewport */}
        <div className="min-h-0 flex-1 overflow-y-auto bg-mist p-3 sm:p-5">
          <StorefrontPreviewFrame
            data={data}
            slug={slug}
            services={services}
            reviews={reviews}
            page={page}
            device={device}
            displayHeight={device === "mobile" ? 640 : 620}
            className={device === "mobile" ? "mx-auto max-w-[390px] shadow-lg" : "w-full shadow-md"}
          />
        </div>
      </div>
    </Modal>
  );
}
