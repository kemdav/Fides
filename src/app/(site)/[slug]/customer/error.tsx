"use client";

import type { JSX } from "react";
import { CustomerStatusCard } from "@/components/customer/customer-status-card";

export default function CustomerError({ reset }: { error: Error & { digest?: string }; reset: () => void }): JSX.Element {
  return <CustomerStatusCard kind="error" reset={reset} />;
}
