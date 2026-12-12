import { readReviewDisplay } from "@/lib/validations/review-display";
import { getStorefrontInitials } from "@/lib/utils";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getStorefrontReviews, toStorefrontReviewItem } from "@/features/reviews";
import { hasPlanFeature } from "@/features/plans/limits";
import { WebsiteSettingsEditor } from "@/components/merchant/website-settings/website-settings-editor";
import { stripSetupMeta } from "@/features/website-setup/model";
import { DEFAULT_BRAND_COLORS } from "@/lib/brand-colors";
import { readAboutPageContent } from "@/lib/validations/website-settings";
import { getStorefrontServices } from "@/lib/storefront";
import type {
  PreviewServiceItem,
  WebsiteSettingsData,
} from "@/components/merchant/website-settings/types";
import { tenantLoginPath } from "@/lib/tenant/login-path";
import { workspaceRole, workspaceRoleFromLabel } from "@/lib/merchant/workspace-roles";
import { loadMerchantTourProgress } from "@/features/tutorial/service";
import { domainVerificationToken } from "@/lib/tenant/domain-dns";

interface MerchantWebsiteSettingsPageProps {
  params: Promise<{ slug: string }>;
}

function formatRoleLabel(role: string | null | undefined): string {
  if (role === "owner") return "Business owner";
  if (role === "admin") return "Workspace admin";
  if (role === "receptionist") return "Receptionist";
  return "Staff member";
}

export async function generateMetadata({
  params,
}: MerchantWebsiteSettingsPageProps): Promise<Metadata> {
  const { slug } = await params;
  const supabase = await createClient();
  const { data: tenant } = await supabase
    .from("tenants")
    .select("name")
    .eq("slug", slug)
    .maybeSingle();

  const title = tenant?.name?.trim()
    ? `Website Settings · ${tenant.name.trim()}`
    : "Website Settings";

  return {
    title,
    description:
      "Manage website branding, homepage and About page content, business information, address, and SEO settings.",
  };
}

export default async function MerchantWebsiteSettingsPage({
  params,
}: MerchantWebsiteSettingsPageProps) {
  const { slug } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(tenantLoginPath(slug, `/${slug}/dashboard/settings/website`));
  }

  const { data: tenant, error: tenantError } = await supabase
    .from("tenants")
    .select(
      "id, name, slug, logo_url, brand_color, secondary_color, accent_color, address, phone, timezone",
    )
    .eq("slug", slug)
    .single();

  if (tenantError || !tenant) {
    notFound();
  }

  const [
    { data: profile },
    { data: membership },
    { data: settings },
    storefrontServices,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, role, tenant_id")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("tenant_memberships")
      .select("role")
      .eq("tenant_id", tenant.id)
      .eq("profile_id", user.id)
      .maybeSingle(),
    supabase
      .from("tenant_settings")
      .select("*")
      .eq("tenant_id", tenant.id)
      .maybeSingle(),
    getStorefrontServices(tenant.id),
  ]);

  // customers also have a membership row, but the workspace is not theirs
  const effectiveRole = workspaceRole(membership?.role) ??
    (profile?.tenant_id === tenant.id ? workspaceRoleFromLabel(profile.role) : undefined);
  if (!effectiveRole) {
    redirect(`/${slug}/dashboard`);
  }
  const canEdit = effectiveRole === "owner";

  const displayName = settings?.display_name || tenant.name;

  const liveData: Partial<WebsiteSettingsData> = {
    businessName: displayName,
    logoInitials: settings?.logo_initials || getStorefrontInitials(displayName),
    logoUrl: tenant.logo_url || "",
    typography: settings?.typography || "Ovo + Mulish",
    mainColor: tenant.brand_color || DEFAULT_BRAND_COLORS.mainColor,
    secondaryColor: tenant.secondary_color || DEFAULT_BRAND_COLORS.secondaryColor,
    accentColor: tenant.accent_color || DEFAULT_BRAND_COLORS.accentColor,
    headline:
      settings?.headline || settings?.tagline || "A little time for yourself.",
    supportingMessage: settings?.supporting_message || "",
    coverPhotoName: settings?.cover_photo_name || "",
    coverPhotoUrl: settings?.cover_photo_url || "",
    homepageAboutPhotoUrl: settings?.homepage_about_photo_url ?? undefined,
    showFeaturedServices: settings?.show_featured_services ?? true,
    reviewDisplay: readReviewDisplay(settings?.review_display),
    showContactDetails: settings?.show_contact_details ?? true,
    businessCategory: settings?.business_category || "Beauty & wellness",
    about: settings?.about || "",
    aboutPage: readAboutPageContent(settings?.about_page),
    businessEmail: settings?.business_email || "",
    phoneNumber: settings?.phone_number || tenant.phone || "",
    instagram: settings?.instagram || "",
    streetAddress: settings?.street_address || tenant.address || "",
    cityProvince: settings?.city_province || "",
    postalCode: settings?.postal_code || "",
    hoursMonFri: settings?.hours_mon_fri || "9:00 AM – 6:00 PM",
    hoursSat: settings?.hours_sat || "10:00 AM – 5:00 PM",
    hoursSun: settings?.hours_sun || "Closed",
    timeZone:
      settings?.time_zone || tenant.timezone || "Asia/Manila (UTC+08:00)",
    showOpeningHours: settings?.show_opening_hours ?? true,
    subdomain: tenant.slug,
    customDomain: settings?.custom_domain || "",
    isDomainVerified: settings?.custom_domain_status === "active",
    isPublished: settings?.is_published === true,
    pageTitle: settings?.page_title || "",
    metaDescription: settings?.meta_description || "",
    allowIndexing: settings?.allow_indexing ?? true,
    socialTitle: settings?.social_title || "",
    socialDescription: settings?.social_description || "",
    socialImageUrl: settings?.social_image_url || "",
    socialImageName: settings?.social_image_name || "",
  };

  const cleanDraft = stripSetupMeta(settings?.draft_settings);
  const draftRecord =
    settings?.draft_settings &&
    typeof settings.draft_settings === "object" &&
    !Array.isArray(settings.draft_settings)
      ? settings.draft_settings
      : null;
  const draftData =
    cleanDraft && draftRecord
      ? {
          ...(cleanDraft as Partial<WebsiteSettingsData>),
          aboutPage: readAboutPageContent(draftRecord.aboutPage ?? liveData.aboutPage),
          ...(draftRecord.reviewDisplay === undefined ? {} : { reviewDisplay: readReviewDisplay(draftRecord.reviewDisplay) }),
          subdomain: tenant.slug,
        }
      : null;

  // the branding guide opens on the first visit. if the saved place cannot be read it stays closed rather than reopen a guide
  // the owner may have closed, and "Show me around" still starts it
  const tours = canEdit
    ? await loadMerchantTourProgress(supabase, tenant.id).catch(() => ({ branding: { status: "dismissed" as const, step: 0 } }))
    : { branding: { status: "dismissed" as const, step: 0 } };

  const { reviews } = await getStorefrontReviews(tenant.id);
  const explicitFeatured = storefrontServices.filter((svc) => svc.featured);
  const previewServices: PreviewServiceItem[] = (
    explicitFeatured.length > 0 ? explicitFeatured : storefrontServices
  )
    .slice(0, 3)
    .map((svc) => ({
      id: svc.id,
      name: svc.name,
      durationMinutes: svc.durationMinutes,
      priceCents: svc.priceCents,
      categoryName: svc.categoryName,
      imageUrl: svc.imageUrl,
      featured: svc.featured,
    }));

  return (
    <WebsiteSettingsEditor
      initialData={liveData}
      initialDraft={draftData}
      tenantSlug={tenant.slug}
      tenantId={tenant.id}
      basePath={`/${tenant.slug}`}
      canEdit={canEdit}
      customDomainAllowed={await hasPlanFeature(tenant.id, "custom_domain_qr")}
      isPublished={settings?.is_published === true}
      previewServices={previewServices}
      publishedReviews={reviews.map(toStorefrontReviewItem)}
      customDomainToken={
        domainVerificationToken(tenant.id, settings?.custom_domain_token)
      }
      userName={profile?.full_name || user.email || "Merchant User"}
      userEmail={user.email || ""}
      userRole={formatRoleLabel(effectiveRole)}
      brandingTour={tours.branding}
    />
  );
}
