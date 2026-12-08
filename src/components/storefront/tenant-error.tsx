"use client";

import type { JSX } from "react";
import { TenantStatusPage } from "./tenant-status-page";
import type { TenantArea } from "./tenant-status-page";

/** the error page inside a business, in the business's own colours. It never shows the error itself */
export function TenantError({ reset, area = "storefront" }: { reset: () => void; area?: TenantArea }): JSX.Element {
  return (
    <TenantStatusPage area={area} badge="Something went wrong" title="We couldn’t load this page" onRetry={reset}
      description="This is on our side, not yours. Try again, and if it keeps happening, head back using one of these links." />
  );
}
