import type { Metadata } from "next";
import type { JSX, ReactNode } from "react";
import { notFound, redirect } from "next/navigation";
import { CustomerDashboardShell } from "@/components/customer/customer-dashboard-shell";
import { InboxProvider } from "@/components/notifications/inbox-provider";
import { readCustomerPortal } from "@/features/customer-appointments/bookings";
import { isSitePublic } from "@/lib/storefront/visibility";
import { createClient } from "@/lib/supabase/server";
import { getTenantBySlug } from "@/lib/supabase/queries";
import { storefrontBookingLoginPath } from "@/lib/tenant/login-path";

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

  const { data: { user } } = await (await createClient()).auth.getUser();
  const portal = user ? await readCustomerPortal(tenant.slug, user.id) : null;
  if (!portal) redirect(storefrontBookingLoginPath(tenant.slug));

  const today = new Intl.DateTimeFormat("en-CA", { timeZone: portal.bookings[0]?.timezone ?? "Asia/Manila" }).format(new Date());

  return (
    <InboxProvider key={tenant.slug} slug={tenant.slug} audience="customer">
      <CustomerDashboardShell key={tenant.slug} name={portal.name} bookings={portal.bookings} today={today}>{children}</CustomerDashboardShell>
    </InboxProvider>
  );
}
