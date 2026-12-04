import { useState } from "react";
import type { JSX } from "react";
import Image from "next/image";
import { cn, getInitials } from "@/lib/utils";
import { useTenant } from "@/providers/tenant-provider";

export function CustomerTenantLogo({ compact = false }: { compact?: boolean }): JSX.Element {
  const { businessName, logo_url: logoUrl } = useTenant();
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const size = compact ? 32 : 44;

  return (
    <span aria-hidden="true" className={cn(
      "relative grid shrink-0 place-items-center overflow-hidden rounded-lg bg-burnt font-semibold text-on-burnt",
      compact ? "size-8 text-xs" : "size-11",
    )}>
      {logoUrl && logoUrl !== failedUrl ? (
        <Image src={logoUrl} alt="" width={size} height={size} unoptimized
          onError={() => setFailedUrl(logoUrl)} className="size-full bg-white object-contain" />
      ) : getInitials(businessName)}
    </span>
  );
}
