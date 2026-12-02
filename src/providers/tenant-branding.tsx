"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { CSSProperties, JSX, ReactNode } from "react";
import { useRouter, useSelectedLayoutSegment } from "next/navigation";
import { tenantColorStyle } from "@/lib/brand-colors";
import type { BrandColors, EditableBrandColors } from "@/lib/brand-colors";

type BrandingContextValue = {
  draftColors: EditableBrandColors | null;
  setDraftColors: (colors: EditableBrandColors | null) => void;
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
  const [draftColors, setDraftColors] = useState<EditableBrandColors | null>(null);
  const segment = useSelectedLayoutSegment();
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
    setDraftColors(null);
    channel.current?.postMessage("published");
  }

  const colors = ((!tenantId || segment === "dashboard") && draftColors) || publishedColors;
  const style = { ...typography, ...tenantColorStyle(colors.mainColor, colors.secondaryColor, colors.accentColor) };

  return (
    <BrandingContext.Provider value={{ draftColors, setDraftColors, notifyPublished, style }}>
      <div className="min-h-dvh bg-powder text-ink" style={style}>{children}</div>
    </BrandingContext.Provider>
  );
}
