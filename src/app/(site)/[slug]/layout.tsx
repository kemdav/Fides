import type { CSSProperties, ReactNode } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { reviewsWorkspace } from "@/components/reviews/review-data";
import { ReviewsProvider } from "@/components/reviews/reviews-context";
import { DEFAULT_BRAND_COLORS } from "@/lib/brand-colors";
import {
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

const GOOGLE_FONTS_HREF =
  "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600;700&family=DM+Serif+Display&family=Inter:wght@400;500;600;700&family=Lora:wght@500;600;700&family=Montserrat:wght@400;500;600;700&family=Mulish:wght@400;500;600;700&family=Ovo&family=Playfair+Display:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Source+Sans+3:wght@400;500;600;700&display=swap";

const TYPOGRAPHY_FONT_MAP: Record<string, { display: string; body: string }> = {
  "Ovo + Mulish": {
    display: "'Ovo', Georgia, serif",
    body: "'Mulish', system-ui, sans-serif",
  },
  "Playfair + Inter": {
    display: "'Playfair Display', Georgia, serif",
    body: "'Inter', system-ui, sans-serif",
  },
  "Cormorant + Plus Jakarta Sans": {
    display: "'Cormorant Garamond', Georgia, serif",
    body: "'Plus Jakarta Sans', system-ui, sans-serif",
  },
  "DM Serif + Montserrat": {
    display: "'DM Serif Display', Georgia, serif",
    body: "'Montserrat', system-ui, sans-serif",
  },
  "Lora + Source Sans 3": {
    display: "'Lora', Georgia, serif",
    body: "'Source Sans 3', system-ui, sans-serif",
  },
};

function getTypographyFonts(typography?: string | null) {
  if (!typography) return TYPOGRAPHY_FONT_MAP["Ovo + Mulish"];
  return TYPOGRAPHY_FONT_MAP[typography] ?? TYPOGRAPHY_FONT_MAP["Ovo + Mulish"];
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
  const showOfflineGate = tenant.status === "active" && !isWorkspaceRoute && !sitePublic;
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

  const fonts = getTypographyFonts(theme?.typography);

  const typography = {
    "--font-display": fonts.display,
    "--font-ovo": fonts.display,
    "--font-sans": fonts.body,
    "--font-mulish": fonts.body,
    fontFamily: fonts.body,
  } as CSSProperties;

  return (
    <TenantBranding
      key={tenant.id}
      tenantId={tenant.id}
      publishedColors={{
        mainColor: tenant.brand_color || theme?.brandColor || DEFAULT_BRAND_COLORS.mainColor,
        secondaryColor: tenant.secondary_color || DEFAULT_BRAND_COLORS.secondaryColor,
        accentColor: accentColor || DEFAULT_BRAND_COLORS.accentColor,
      }}
      typography={typography}
    >
      <link rel="stylesheet" href={GOOGLE_FONTS_HREF} />
      <TenantProvider tenant={tenantContextValue}>
        {showOfflineGate && !canPreviewOffline ? (
          <StorefrontOfflineView businessName={businessName} />
        ) : (
          <>
            {showOfflineGate && canPreviewOffline ? (
              <StorefrontPreviewBanner slug={tenant.slug} />
            ) : null}
            {tenant.slug === reviewsWorkspace ? <ReviewsProvider>{children}</ReviewsProvider> : children}
          </>
        )}
      </TenantProvider>
    </TenantBranding>
  );
}
