"use client";

import { createContext, useContext, useEffect, useRef } from "react";
import type { CSSProperties, JSX, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { tenantColorStyle } from "@/lib/brand-colors";
import type { BrandColors } from "@/lib/brand-colors";

type BrandingContextValue = {
  notifyPublished: () => void;
  style: CSSProperties;
};

const BrandingContext = createContext<BrandingContextValue | null>(null);

export function useTenantBranding(): BrandingContextValue | null {
  return useContext(BrandingContext);
}

export function TenantBranding({
  tenantId,
  publishedColors,
  typography,
  children,
}: {
  tenantId?: string;
  publishedColors: BrandColors;
  typography?: CSSProperties;
  children: ReactNode;
}): JSX.Element {
  const router = useRouter();
  const channel = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    if (!tenantId || typeof BroadcastChannel === "undefined") return;
    const updates = new BroadcastChannel(`fides:branding:${tenantId}`);
    channel.current = updates;
    // refresh published data in other same-origin tabs without sending a draft over the channel
    updates.onmessage = (event: MessageEvent<unknown>) => {
      if (event.data === "published") router.refresh();
    };
    return () => {
      channel.current = null;
      updates.close();
    };
  }, [router, tenantId]);

  function notifyPublished(): void {
    channel.current?.postMessage("published");
  }

  const { mainColor, secondaryColor, accentColor } = publishedColors;
  const style = { ...typography, ...tenantColorStyle(mainColor, secondaryColor, accentColor) };

  return (
    <BrandingContext.Provider value={{ notifyPublished, style }}>
      <div className="min-h-dvh bg-powder text-ink" style={style}>{children}</div>
    </BrandingContext.Provider>
  );
}
