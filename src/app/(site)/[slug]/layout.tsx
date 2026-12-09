import type { ReactNode } from "react";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { reviewsWorkspace } from "@/components/reviews/review-data";
import { ReviewsProvider } from "@/components/reviews/reviews-context";
import { BookingTourProvider } from "@/features/tutorial/booking-tour";
import type { BookingTourSync } from "@/features/tutorial/booking-tour";
import { loadTourState } from "@/features/tutorial/service";
import { logError } from "@/lib/log";
import {
  DEFAULT_BRAND_COLORS,
  getStorefrontTypographyStyle,
  STOREFRONT_GOOGLE_FONTS_HREF,
} from "@/lib/brand-colors";
import {
  isBookingLinkRoute,
  isWorkspaceUtilityRoute,
  loadSuspendedViewerState,
  resolveSuspendedRouteAction,
  suspendedWorkspacePath,
} from "@/lib/merchant/tenant-status";
import { canViewStorefront, getStorefrontTenant } from "@/lib/storefront";
import { isSitePublic } from "@/lib/storefront/visibility";
import { getTenantBySlug } from "@/lib/supabase/queries";
import { createClient } from "@/lib/supabase/server";
import {
  StorefrontOfflineView,
  StorefrontPreviewBanner,
} from "@/components/storefront/storefront-offline-view";
import { TenantBranding } from "@/providers/tenant-branding";
import {
  TenantProvider,
  type TenantContextValue,
} from "@/providers/tenant-provider";

/** a customer's place in the booking guide. guests, who have no sign-in cookie, cost no database call */
async function loadBookingTour(tenantId: string): Promise<BookingTourSync> {
  const signedIn = (await cookies()).getAll().some(({ name }) => /^sb-.+-auth-token/.test(name));
  if (!signedIn) return { syncs: false };
  try {
    return await loadTourState(await createClient(), tenantId, "booking");
  } catch (error) {
    logError("tutorial.load", error);
    return { syncs: false };
  }
}

interface TenantLayoutProps {
  children: ReactNode;
  params: Promise<{ slug: string }>;
}

export default async function TenantLayout({
  children,
  params,
}: TenantLayoutProps) {
  const [{ slug }, headerStore] = await Promise.all([params, headers()]);
  const [tenant, theme] = await Promise.all([
    getTenantBySlug(slug),
    getStorefrontTenant(slug),
  ]);

  if (!tenant || (tenant.status !== "active" && tenant.status !== "suspended")) {
    notFound();
  }

  const pathname = headerStore.get("x-pathname") ?? "";
  if (tenant.status === "suspended") {
    const routeAction = resolveSuspendedRouteAction(tenant.slug, pathname);
    if (routeAction === "redirect") {
      redirect(suspendedWorkspacePath(tenant.slug));
    }
    if (routeAction === "owner-billing-only") {
      const viewer = await loadSuspendedViewerState(await createClient(), tenant.id);
      if (!viewer.isOwner) {
        redirect(suspendedWorkspacePath(tenant.slug));
      }
    }
  }

  const isWorkspaceRoute = isWorkspaceUtilityRoute(tenant.slug, pathname);
  const sitePublic = isSitePublic(tenant.status, tenant.is_published);
  const showOfflineGate = tenant.status === "active" && !isWorkspaceRoute && !isBookingLinkRoute(tenant.slug, pathname) && !sitePublic;
  const canPreviewOffline = showOfflineGate
    ? await canViewStorefront(tenant.id, tenant.status, tenant.is_published, true)
    : false;

  const businessName = tenant.display_name?.trim() || tenant.name;
  const accentColor = tenant.accent_color || theme?.accentColor || null;

  const tenantContextValue: TenantContextValue = {
    id: tenant.id,
    tenant_id: tenant.id,
    name: tenant.name,
    businessName,
    business_name: businessName,
    slug: tenant.slug,
    status: tenant.status,
    logo_url: tenant.logo_url,
    brand_color: tenant.brand_color,
    accentColor,
    display_name: tenant.display_name,
    about: tenant.about,
    phone: tenant.phone,
    address: tenant.address,
    email: tenant.email,
    headline: tenant.headline,
    supporting_message: tenant.supporting_message,
    cover_photo_url: tenant.cover_photo_url,
    hours_mon_fri: tenant.hours_mon_fri,
    hours_sat: tenant.hours_sat,
    hours_sun: tenant.hours_sun,
    show_opening_hours: tenant.show_opening_hours,
    show_contact_details: theme?.showContactDetails ?? true,
  };

  const typography = getStorefrontTypographyStyle(theme?.typography);
  const tour = await loadBookingTour(tenant.id);

  return (
    <TenantBranding
      key={tenant.id}
      tenantId={tenant.id}
      publishedColors={{
        mainColor: tenant.brand_color || theme?.brandColor || DEFAULT_BRAND_COLORS.mainColor,
        secondaryColor: tenant.secondary_color || theme?.secondaryColor || DEFAULT_BRAND_COLORS.secondaryColor,
        accentColor: accentColor || DEFAULT_BRAND_COLORS.accentColor,
      }}
      typography={typography}
    >
      <link rel="stylesheet" href={STOREFRONT_GOOGLE_FONTS_HREF} />
      <TenantProvider tenant={tenantContextValue}>
        {showOfflineGate && !canPreviewOffline ? (
          <StorefrontOfflineView businessName={businessName} />
        ) : (
          <>
            {showOfflineGate && canPreviewOffline ? (
              <StorefrontPreviewBanner slug={tenant.slug} />
            ) : null}
            <BookingTourProvider slug={tenant.slug} sync={tour}>
              {tenant.slug === reviewsWorkspace ? <ReviewsProvider>{children}</ReviewsProvider> : children}
            </BookingTourProvider>
          </>
        )}
      </TenantProvider>
    </TenantBranding>
  );
}
