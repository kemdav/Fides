"use client";

import type { JSX } from "react";
import { TenantStatusPage } from "./tenant-status-page";
import type { TenantArea } from "./tenant-status-page";

/** the 404 inside a business: its logo or initials, name and palette, never the Fides mascot */
export function TenantNotFound({ area = "storefront" }: { area?: TenantArea }): JSX.Element {
  return (
    <TenantStatusPage area={area} badge="404 · Page not found" title="We can’t find that page"
      description="The link may be broken or the page may have moved. Try one of these instead." />
  );
}
