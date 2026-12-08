"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const getOrigin = () => window.location.origin;
const getServerOrigin = () => "";

export function useStorefrontOrigin(): string {
  return useSyncExternalStore(subscribe, getOrigin, getServerOrigin);
}

export function storefrontUrl(origin: string, slug: string): string {
  return `${origin}/${encodeURIComponent(slug.trim().toLowerCase())}`;
}
