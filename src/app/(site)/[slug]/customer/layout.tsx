import type { Metadata } from "next";
import type { JSX, ReactNode } from "react";
import { CustomerDashboardShell } from "@/components/customer/customer-dashboard-shell";
import { getManilaTodayKey } from "@/lib/date-utils";

export const metadata: Metadata = {
  title: "Customer Portal",
  robots: { index: false },
};

export default function CustomerLayout({ children }: { children: ReactNode }): JSX.Element {
  return <CustomerDashboardShell referenceDay={getManilaTodayKey()}>{children}</CustomerDashboardShell>;
}
