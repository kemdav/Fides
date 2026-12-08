import type { Metadata } from "next";
import type { JSX, ReactNode } from "react";
import { notFound, redirect } from "next/navigation";
import { CustomerDashboardShell } from "@/components/customer/customer-dashboard-shell";
import { InboxProvider } from "@/components/notifications/inbox-provider";
import { readCustomerPortal } from "@/features/customer-appointments/bookings";
import { readPortalCatalog } from "@/features/customer-appointments/catalog";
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
}): Promise<JSX.Element | null> {
  const { slug } = await params;
  const tenant = await getTenantBySlug(slug);
  if (!tenant || tenant.status !== "active") notFound();
  if (!isSitePublic(tenant.status, tenant.is_published)) return null;

  const { data: { user } } = await (await createClient()).auth.getUser();
  const portal = user ? await readCustomerPortal(tenant.slug, user.id) : null;
  if (!user || !portal) redirect(storefrontBookingLoginPath(tenant.slug));

  const catalog = await readPortalCatalog(tenant.slug, { name: portal.name, email: user.email ?? "", phone: portal.phone });
  const timezone = catalog?.branches[0]?.bootstrap.rules.timezone ?? portal.bookings[0]?.timezone ?? "Asia/Manila";
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(new Date());

  return (
    <InboxProvider key={tenant.slug} slug={tenant.slug} audience="customer">
      <CustomerDashboardShell key={tenant.slug} name={portal.name} bookings={portal.bookings} catalog={catalog}
        timezone={timezone} today={today}>
        {children}
      </CustomerDashboardShell>
    </InboxProvider>
  );
}
