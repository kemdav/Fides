import type { Metadata } from "next";
import type { JSX, ReactNode } from "react";
import { notFound } from "next/navigation";
import { CustomerDashboardShell } from "@/components/customer/customer-dashboard-shell";
import { InboxProvider } from "@/components/notifications/inbox-provider";
import { getManilaTodayKey } from "@/lib/date-utils";
import { isSitePublic } from "@/lib/storefront/visibility";
import { getTenantBySlug } from "@/lib/supabase/queries";

export const metadata: Metadata = {
  title: "Customer Portal",
  robots: { index: false },
};

export default async function CustomerLayout({ children, params }: {
  children: ReactNode;
  params: Promise<{ slug: string }>;
}): Promise<JSX.Element> {
  const { slug } = await params;
  const tenant = await getTenantBySlug(slug);
  if (!tenant || !isSitePublic(tenant.status, tenant.is_published)) notFound();

  return (
    <InboxProvider key={tenant.slug} slug={tenant.slug} audience="customer">
      <CustomerDashboardShell key={tenant.slug} referenceDay={getManilaTodayKey()}>{children}</CustomerDashboardShell>
    </InboxProvider>
  );
}
