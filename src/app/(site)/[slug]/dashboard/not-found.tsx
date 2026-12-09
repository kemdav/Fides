import type { JSX } from "react";
import { TenantNotFound } from "@/components/storefront/tenant-not-found";

export default function DashboardNotFound(): JSX.Element {
  return <TenantNotFound area="dashboard" />;
}
