"use client";

import { Spinner } from "@/components/ui/spinner";
import { useOptionalTenant } from "@/providers/tenant-provider";
import { getInitials } from "@/lib/utils";

/**
 * Full page loading screen. Inside a business's pages it shows that business: its logo (or
 * initials) and name, in its own colours. Everywhere else it shows Fides.
 */
export function PageLoading({ label = "Loading…", labelId }: { label?: string; labelId?: string } = {}) {
  const tenant = useOptionalTenant();

  return (
    <main className="flex min-h-dvh w-full flex-col items-center justify-center gap-5 bg-powder px-4 text-center" aria-busy="true">
      {tenant ? (
        <>
          {tenant.logo_url ? (
            // logos live in public storage at unknown sizes, and this screen is on show only briefly
            // eslint-disable-next-line @next/next/no-img-element
            <img src={tenant.logo_url} alt="" className="size-20 rounded-2xl object-cover" />
          ) : (
            <span aria-hidden className="grid size-20 place-items-center rounded-2xl bg-burnt font-display text-3xl text-on-burnt">
              {getInitials(tenant.businessName)}
            </span>
          )}
          <p className="max-w-full break-words font-display text-3xl leading-tight text-burnt">{tenant.businessName}</p>
        </>
      ) : (
        <p className="font-display text-5xl leading-none text-burnt">Fides</p>
      )}
      <div role="status" className="flex items-center gap-3 text-base/6 font-semibold text-muted">
        <Spinner className="text-burnt" />
        <span id={labelId}>{label}</span>
      </div>
    </main>
  );
}
