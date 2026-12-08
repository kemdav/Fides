"use client";

import { useState } from "react";
import type { JSX } from "react";
import Image from "next/image";
import { cn, getInitials } from "@/lib/utils";
import { useTenant } from "@/providers/tenant-provider";

export function CustomerTenantLogo({
  compact = false,
  display = false,
  eager = false,
}: {
  compact?: boolean;
  display?: boolean;
  eager?: boolean;
}): JSX.Element {
  const { businessName, logo_url: logoUrl } = useTenant();
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const size = display ? 144 : compact ? 32 : 44;

  return (
    <span aria-hidden="true" className={cn(
      "relative grid shrink-0 place-items-center overflow-hidden font-semibold",
      display
        ? "size-24 rounded-2xl border border-hairline bg-white p-3 text-3xl text-burnt shadow-card md:size-36 md:p-4 md:text-4xl"
        : cn("rounded-lg bg-burnt text-on-burnt", compact ? "size-8 text-xs" : "size-11"),
    )}>
      {logoUrl && logoUrl !== failedUrl ? (
        <Image src={logoUrl} alt="" width={size} height={size} unoptimized loading={eager ? "eager" : undefined}
          onError={() => setFailedUrl(logoUrl)} className="size-full bg-white object-contain" />
      ) : getInitials(businessName)}
    </span>
  );
}
