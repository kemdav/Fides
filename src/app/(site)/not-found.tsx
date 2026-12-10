import type { Metadata } from "next";
import type { ReactNode } from "react";
import { headers } from "next/headers";
import PlatformNotFound from "@/app/not-found";
import { StorefrontOfflineView } from "@/components/storefront/storefront-offline-view";
import { TenantNotFound } from "@/components/storefront/tenant-not-found";
import { TenantShell } from "@/components/storefront/tenant-shell";
import { isBookingLinkRoute, isWorkspaceUtilityRoute } from "@/lib/merchant/tenant-status";
import { getStorefrontTenant } from "@/lib/storefront";
import { isSitePublic } from "@/lib/storefront/visibility";
import { getTenantBySlug } from "@/lib/supabase/queries";
import { isWorkspaceSlug } from "@/lib/tenant/login-path";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: false },
};

/**
 * the 404 for a business address, thrown by the business layout so the status is a real 404.
 * an unpublished website shows its offline screen, anything else the business's own not-found page.
 */
export default async function SiteNotFound(): Promise<ReactNode> {
  const pathname = (await headers()).get("x-pathname") ?? "";
  const slug = pathname.split("/")[1];
  const [tenant, theme] = isWorkspaceSlug(slug)
    ? await Promise.all([getTenantBySlug(slug), getStorefrontTenant(slug)])
    : [null, null];
  if (!tenant || (tenant.status !== "active" && tenant.status !== "suspended")) return <PlatformNotFound />;

  const offline = tenant.status === "active"
    && !isSitePublic(tenant.status, tenant.is_published)
    && !isWorkspaceUtilityRoute(tenant.slug, pathname)
    && !isBookingLinkRoute(tenant.slug, pathname);

  return (
    <TenantShell tenant={tenant} theme={theme}>
      {offline
        ? <StorefrontOfflineView businessName={tenant.display_name?.trim() || tenant.name} />
        : <TenantNotFound area={pathname.startsWith(`/${tenant.slug}/dashboard`) ? "dashboard" : "storefront"} />}
    </TenantShell>
  );
}
