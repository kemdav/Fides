import type { JSX } from "react";
import { CustomerStatusCard } from "@/components/customer/customer-status-card";

export default function CustomerNotFound(): JSX.Element {
  return <CustomerStatusCard kind="not-found" />;
}
