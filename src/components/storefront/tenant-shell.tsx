import type { ReactNode } from "react";
import {
  DEFAULT_BRAND_COLORS,
  getStorefrontTypographyStyle,
  STOREFRONT_GOOGLE_FONTS_HREF,
} from "@/lib/brand-colors";
import type { StorefrontTenant } from "@/lib/storefront";
import type { TenantData } from "@/lib/supabase/queries";
import { TenantBranding } from "@/providers/tenant-branding";
import { TenantProvider, type TenantContextValue } from "@/providers/tenant-provider";

/** the business's colours, fonts and details around anything shown under its address, including its not-found screens */
export function TenantShell({ tenant, theme, children }: {
  tenant: TenantData;
  theme: StorefrontTenant | null;
  children: ReactNode;
}): ReactNode {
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

  return (
    <TenantBranding
      key={tenant.id}
      tenantId={tenant.id}
      publishedColors={{
        mainColor: tenant.brand_color || theme?.brandColor || DEFAULT_BRAND_COLORS.mainColor,
        secondaryColor: tenant.secondary_color || theme?.secondaryColor || DEFAULT_BRAND_COLORS.secondaryColor,
        accentColor: accentColor || DEFAULT_BRAND_COLORS.accentColor,
      }}
      typography={getStorefrontTypographyStyle(theme?.typography)}
    >
      <link rel="stylesheet" href={STOREFRONT_GOOGLE_FONTS_HREF} />
      <TenantProvider tenant={tenantContextValue}>{children}</TenantProvider>
    </TenantBranding>
  );
}
