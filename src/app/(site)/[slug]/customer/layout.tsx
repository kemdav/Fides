import type { Metadata } from "next";
import type { JSX, ReactNode } from "react";
import { notFound, redirect } from "next/navigation";
import { CustomerDashboardShell } from "@/components/customer/customer-dashboard-shell";
import { getCustomerDashboardData } from "@/features/customer-dashboard";
import { InboxProvider } from "@/components/notifications/inbox-provider";
import { getManilaTodayKey } from "@/lib/date-utils";
import { isSitePublic } from "@/lib/storefront/visibility";
import { storefrontBookingLoginPath } from "@/lib/tenant/login-path";
import { getTenantBySlug } from "@/lib/supabase/queries";
import { createClient } from "@/lib/supabase/server";
import { CustomerDashboardTutorial } from "@/features/tutorial/customer-dashboard-tutorial";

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

  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  const hasAuthError = Boolean(error && error.name !== "AuthSessionMissingError" && error.status !== 401 &&
    error.code !== "session_not_found" && error.code !== "refresh_token_not_found");
  if (!user && !hasAuthError) {
    redirect(storefrontBookingLoginPath(slug));
  }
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
      : null;

  return (
    <InboxProvider key={tenant.slug} slug={tenant.slug} audience="customer">
      <CustomerDashboardTutorial slug={tenant.slug}>
        <CustomerDashboardShell key={tenant.slug} referenceDay={getManilaTodayKey()} customerName={customerName}
          dashboardData={dashboardData} dashboardMessage={dashboardMessage}>
          {children}
        </CustomerDashboardShell>
      </CustomerDashboardTutorial>
    </InboxProvider>
  );
}
