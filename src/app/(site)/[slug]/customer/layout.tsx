import type { Metadata } from "next";
import type { JSX, ReactNode } from "react";
import { notFound, redirect } from "next/navigation";
import { CustomerDashboardShell } from "@/components/customer/customer-dashboard-shell";
import { getCustomerDashboardData } from "@/features/customer-dashboard";
import { InboxProvider } from "@/components/notifications/inbox-provider";
import { readCustomerPortal } from "@/features/customer-appointments/bookings";
import { readPortalCatalog } from "@/features/customer-appointments/catalog";
import { isSitePublic } from "@/lib/storefront/visibility";
import { createClient } from "@/lib/supabase/server";
import { getTenantBySlug } from "@/lib/supabase/queries";
<<<<<<< HEAD
import { createClient } from "@/lib/supabase/server";
=======
import { storefrontBookingLoginPath } from "@/lib/tenant/login-path";
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577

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

<<<<<<< HEAD
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  const hasAuthError = Boolean(error && error.name !== "AuthSessionMissingError" && error.status !== 401 &&
    error.code !== "session_not_found" && error.code !== "refresh_token_not_found");
  const dashboardResult = user
    ? await getCustomerDashboardData(supabase, tenant.id, user.id)
    : null;
  const dashboardData = dashboardResult?.ok ? dashboardResult.value : null;
  const metadataName = user?.user_metadata.full_name;
  const customerName = dashboardData?.customerName
    || (typeof metadataName === "string" ? metadataName.trim() : "")
    || "Customer";
  const dashboardMessage = dashboardResult && !dashboardResult.ok
    ? dashboardResult.error
    : hasAuthError
      ? "Your customer dashboard is temporarily unavailable. Refresh to try again."
      : user
        ? null
        : "Sign in to see your customer dashboard.";

  return (
    <InboxProvider key={tenant.slug} slug={tenant.slug} audience="customer">
      <CustomerDashboardShell key={tenant.slug} referenceDay={getManilaTodayKey()} customerName={customerName}
        dashboardData={dashboardData} dashboardMessage={dashboardMessage}>
=======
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
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577
        {children}
      </CustomerDashboardShell>
    </InboxProvider>
  );
}
