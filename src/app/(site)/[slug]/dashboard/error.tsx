"use client";

import type { JSX } from "react";
import { TenantError } from "@/components/storefront/tenant-error";

export default function DashboardError({ reset }: { error: Error & { digest?: string }; reset: () => void }): JSX.Element {
  return <TenantError area="dashboard" reset={reset} />;
}
