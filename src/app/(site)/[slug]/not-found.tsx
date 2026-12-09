import type { Metadata } from "next";
import { TenantNotFound } from "@/components/storefront/tenant-not-found";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return <TenantNotFound />;
}
