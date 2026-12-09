"use client";

import type { JSX } from "react";
import { TenantError } from "@/components/storefront/tenant-error";

// covers the storefront, the customer portal and the workspace, so a crash keeps the business's own look
export default function BusinessError({ reset }: { error: Error & { digest?: string }; reset: () => void }): JSX.Element {
  return <TenantError reset={reset} />;
}
