"use server";

import { readReviewDisplay } from "@/lib/validations/review-display";
import { getStorefrontInitials } from "@/lib/utils";
import dns from "node:dns/promises";
import { revalidatePath } from "next/cache";
import { normalizeWebsitePhone } from "@/lib/website-phone";
import { createClient } from "@/lib/supabase/server";
import { SUSPENDED_MESSAGE } from "@/lib/merchant/tenant-status";
import { dbErrorMessage } from "@/lib/db-errors";
import {
  websiteSettingsSchema,
  COVER_PHOTO_REQUIRED,
  readAboutPageContent,
  readContactPageContent,
  websiteSettingsDraftSchema,
  subdomainSchema,
  customDomainSchema,
  assetTypeSchema,
  validateWebsiteAsset,
} from "@/lib/validations/website-settings";
import type { WebsiteSettingsData } from "@/components/merchant/website-settings/types";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { fail, ok } from "@/lib/result";
import type { ActionResult as WebsiteVisibilityResult } from "@/lib/result";
import { hasTenantAboutPhotos, isTenantWebsitePhoto, saveWebsiteAsset, setWebsiteVisibility, websiteVisibilitySchema } from "@/features/website-settings";
import { stripSetupMeta } from "@/features/website-setup/model";
import { hasPlanFeature } from "@/features/plans/limits";

const CUSTOM_DOMAIN_NOT_IN_PLAN = "A custom domain is not part of your plan. Change plan under Subscription to use one.";

export type ActionResult<T = unknown> =
  | { success: true; message: string; data?: T; isDemo?: boolean }
  | { success: false; error: string };

type TenantMemberAuth =
  | {
      success: true;
      userId: string;
      tenantId: string;
      tenantSlug: string;
      tenantStatus: string;
      isOwner: boolean;
      isDemo: false;
    }
  | { success: false; error: string; statusCode: number; isDemo?: boolean };

function normalizeIanaTimezone(raw: string | null | undefined): string {
  const candidate = (raw ?? "").trim().split(/\s+/)[0] || "Asia/Manila";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: candidate });
    return candidate;
  } catch {
    return "Asia/Manila";
  }
}

function revalidateWebsitePaths(slug?: string | null, previousSlug?: string | null) {
  revalidatePath("/dashboard/settings/website");
  revalidatePath("/website-settings");
  revalidatePath("/");

  const slugs = new Set([slug, previousSlug].filter((s): s is string => Boolean(s)));
  for (const s of slugs) {
    revalidatePath(`/${s}/dashboard/settings/website`);
    revalidatePath(`/${s}`, "layout");
    revalidatePath(`/${s}`);
    revalidatePath(`/${s}/about`);
    revalidatePath(`/${s}/services`);
    revalidatePath(`/${s}/contact`);
  }
}

/**
 * Authenticates the current user and verifies membership in the target tenant.
 * Returns `isOwner` so reads can allow Staff read-only access while writes require Owner.
 */
async function authenticateTenantMember(
  tenantIdParam?: string
): Promise<TenantMemberAuth> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (!user || authError) {
    return {
      success: false,
      error: "Authentication required.",
      statusCode: 401,
      isDemo: true,
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", user.id)
    .maybeSingle();

  const targetTenantId = tenantIdParam || profile?.tenant_id;

  if (!targetTenantId) {
    return {
      success: false,
      error: "No active tenant associated with this account.",
      statusCode: 403,
    };
  }

  const { data: membership } = await supabase
    .from("tenant_memberships")
    .select("role")
    .eq("tenant_id", targetTenantId)
    .eq("profile_id", user.id)
    .maybeSingle();

  const isMember =
    Boolean(membership) || profile?.tenant_id === targetTenantId;

  if (!isMember) {
    return {
      success: false,
      error: "Access Denied: You do not belong to this workspace.",
      statusCode: 403,
    };
  }

  const isOwner = membership?.role === "owner";

  const { data: tenant } = await supabase
    .from("tenants")
    .select("slug, status")
    .eq("id", targetTenantId)
    .maybeSingle();

  return {
    success: true,
    userId: user.id,
    tenantId: targetTenantId,
    tenantSlug: tenant?.slug ?? "",
    tenantStatus: tenant?.status ?? "",
    isOwner,
    isDemo: false,
  };
}

/**
 * Strictly enforces Owner role for all mutating website settings actions.
 */
async function authenticateOwner(
  tenantIdParam?: string
): Promise<TenantMemberAuth> {
  const auth = await authenticateTenantMember(tenantIdParam);
  if (!auth.success) return auth;

  if (!auth.isOwner) {
    return {
      success: false,
      error:
        "Access Denied: Only business owners have permission to modify website settings.",
      statusCode: 403,
    };
  }

  if (auth.tenantStatus === "suspended" || auth.tenantStatus === "archived") {
    return {
      success: false,
      error: SUSPENDED_MESSAGE,
      statusCode: 403,
    };
  }

  return auth;
}

/**
 * Fetches both live published settings and working draft for a tenant.
 * Permitted for Owners and read-only Staff members.
 */
export async function getWebsiteSettingsAction(
  tenantIdParam?: string
): Promise<
  ActionResult<{
    live: Partial<WebsiteSettingsData>;
    draft: Partial<WebsiteSettingsData> | null;
    canEdit: boolean;
    customDomainToken: string;
  }>
> {
  const auth = await authenticateTenantMember(tenantIdParam);
  if (!auth.success) {
    if (auth.isDemo) {
      return {
        success: true,
        message: "Demo mode active.",
        isDemo: true,
        data: { live: {}, draft: null, canEdit: true, customDomainToken: "" },
      };
    }
    return { success: false, error: auth.error };
  }

  const supabase = await createClient();

  const { data: tenant } = await supabase
    .from("tenants")
    .select(
      "name, slug, logo_url, brand_color, secondary_color, accent_color, address, phone, timezone"
    )
    .eq("id", auth.tenantId)
    .single();

  const { data: settings } = await supabase
    .from("tenant_settings")
    .select("*")
    .eq("tenant_id", auth.tenantId)
    .maybeSingle();

  const displayName =
    settings?.display_name || tenant?.name || "Bella Vita Salon & Spa";

  const liveData: Partial<WebsiteSettingsData> = {
    businessName: displayName,
    logoInitials: settings?.logo_initials || getStorefrontInitials(displayName),
    subdomain: tenant?.slug || "bellavita",
    logoUrl: tenant?.logo_url || "",
    isPublished: settings?.is_published === true,
    typography: settings?.typography || "Ovo + Mulish",
    mainColor: tenant?.brand_color || "#FFFFEB",
    secondaryColor: tenant?.secondary_color || "#ADD8E6",
    accentColor: tenant?.accent_color || "#CC5000",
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
    contactPage: readContactPageContent(settings?.contact_page),
    businessEmail: settings?.business_email || "",
    phoneNumber: settings?.phone_number || tenant?.phone || "",
    instagram: settings?.instagram || "",
    streetAddress: settings?.street_address || tenant?.address || "",
    cityProvince: settings?.city_province || "",
    postalCode: settings?.postal_code || "",
    hoursMonFri: settings?.hours_mon_fri || "9:00 AM – 6:00 PM",
    hoursSat: settings?.hours_sat || "10:00 AM – 5:00 PM",
    hoursSun: settings?.hours_sun || "Closed",
    timeZone:
      settings?.time_zone || tenant?.timezone || "Asia/Manila (UTC+08:00)",
    showOpeningHours: settings?.show_opening_hours ?? true,
    customDomain: settings?.custom_domain || "",
    isDomainVerified: settings?.custom_domain_status === "active",
    pageTitle: settings?.page_title || "",
    metaDescription: settings?.meta_description || "",
    allowIndexing: settings?.allow_indexing ?? true,
    socialTitle: settings?.social_title || "",
    socialDescription: settings?.social_description || "",
    socialImageUrl: settings?.social_image_url || "",
    socialImageName: settings?.social_image_name || "",
  };

  const draftSettings = settings?.draft_settings;
  const cleanDraft = stripSetupMeta(draftSettings);
  const draftRecord =
    draftSettings &&
    typeof draftSettings === "object" &&
    !Array.isArray(draftSettings)
      ? draftSettings
      : null;
  const draftData =
    cleanDraft && draftRecord
      ? {
          ...(cleanDraft as Partial<WebsiteSettingsData>),
          aboutPage: readAboutPageContent(draftRecord.aboutPage ?? liveData.aboutPage),
          contactPage: readContactPageContent(draftRecord.contactPage ?? liveData.contactPage),
          subdomain: liveData.subdomain || "bellavita",
        }
      : null;

  return {
    success: true,
    message: "Settings loaded successfully.",
    data: {
      live: liveData,
      draft: draftData,
      canEdit: auth.isOwner,
      customDomainToken:
        settings?.custom_domain_token ||
        `fides-verify=${auth.tenantId.slice(0, 12)}`,
    },
  };
}

/**
 * Saves working draft changes without altering the live website.
 */
export async function saveWebsiteDraftAction(
  data: WebsiteSettingsData,
  tenantIdParam?: string
): Promise<ActionResult> {
  const parsed = websiteSettingsDraftSchema.safeParse(data);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid settings.",
    };
  }

  const auth = await authenticateOwner(tenantIdParam);
  if (!auth.success) {
    if (auth.isDemo) {
      return {
        success: true,
        message: "Draft saved (Demo mode: session retained).",
        isDemo: true,
      };
    }
    return { success: false, error: auth.error };
  }
  if (!auth.tenantSlug) {
    return {
      success: false,
      error: "Could not identify the current website address. Try again.",
    };
  }

  if (!isTenantWebsitePhoto(parsed.data.homepageAboutPhotoUrl, auth.tenantId, "homepage-about")) {
    return { success: false, error: "Upload the homepage About photo from this website's settings." };
  }
  if (!hasTenantAboutPhotos(parsed.data.aboutPage, auth.tenantId)) {
    return { success: false, error: "Upload About page photos from this website's settings." };
  }
  if (!isTenantWebsitePhoto(parsed.data.contactPage.heroPhotoUrl, auth.tenantId, "contact-hero")) {
    return { success: false, error: "Upload the Contact page hero photo from this website's settings." };
  }

  const supabase = await createClient();

  // preserve wizard resume metadata when saving from advanced website settings
  const { data: currentDraftRow } = await supabase
    .from("tenant_settings")
    .select("draft_settings")
    .eq("tenant_id", auth.tenantId)
    .maybeSingle();
  const currentDraft = currentDraftRow?.draft_settings;
  const preservedSetup =
    currentDraft &&
    typeof currentDraft === "object" &&
    !Array.isArray(currentDraft) &&
    currentDraft._setup !== undefined
      ? { _setup: currentDraft._setup }
      : {};

  const { error } = await supabase.from("tenant_settings").upsert(
    {
      tenant_id: auth.tenantId,
      draft_settings: { ...parsed.data, subdomain: auth.tenantSlug, ...preservedSetup },
    },
    { onConflict: "tenant_id" }
  );

  if (error) {
    return { success: false, error: dbErrorMessage("website.draft", error, "The draft could not be saved.") };
  }

  revalidateWebsitePaths(auth.tenantSlug);
  return { success: true, message: "Draft saved successfully." };
}

export async function setWebsiteVisibilityAction(raw: unknown): Promise<WebsiteVisibilityResult> {
  const parsed = websiteVisibilitySchema.safeParse(raw);
  if (!parsed.success) return fail("VALIDATION", "Invalid website visibility request.");

  const client = await createClient();
  const access = await resolveTenantAccess(client, parsed.data.tenantId);
  const result = await setWebsiteVisibility(client, access, parsed.data.isPublished);
  if (!result.ok) return result;

  revalidateWebsitePaths(result.value.slug);
  return ok(undefined);
}

/**
 * Commits draft settings to the live customer-facing website.
 */
export async function publishWebsiteSettingsAction(
  data?: WebsiteSettingsData,
  tenantIdParam?: string
): Promise<ActionResult<{ subdomain: string }>> {
  const auth = await authenticateOwner(tenantIdParam);
  if (!auth.success) {
    if (auth.isDemo) {
      if (data?.isPublished && (typeof data.coverPhotoUrl !== "string" || !data.coverPhotoUrl.trim())) {
        return { success: false, error: COVER_PHOTO_REQUIRED };
      }
      return {
        success: true,
        message: "Website published (Demo mode).",
        data: { subdomain: data?.subdomain || "bellavita" },
        isDemo: true,
      };
    }
    return { success: false, error: auth.error };
  }

  const supabase = await createClient();

  let toPublish: unknown = data;
  if (!toPublish) {
    const { data: settingsRow } = await supabase
      .from("tenant_settings")
      .select("draft_settings")
      .eq("tenant_id", auth.tenantId)
      .single();

    const cleanDraft = stripSetupMeta(settingsRow?.draft_settings);
    if (!cleanDraft) {
      return {
        success: false,
        error: "No unpublished changes found to publish.",
      };
    }
    toPublish = {
      ...cleanDraft,
      subdomain: auth.tenantSlug,
      ...(typeof cleanDraft.phoneNumber === "string"
        ? { phoneNumber: normalizeWebsitePhone(cleanDraft.phoneNumber) }
        : {}),
    };
  }

  const parsed = websiteSettingsSchema.safeParse(toPublish);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid settings data.",
    };
  }
  const valid = parsed.data;
  if (!isTenantWebsitePhoto(valid.homepageAboutPhotoUrl, auth.tenantId, "homepage-about")) {
    return { success: false, error: "Upload the homepage About photo from this website's settings." };
  }
  if (!hasTenantAboutPhotos(valid.aboutPage, auth.tenantId)) {
    return { success: false, error: "Upload About page photos from this website's settings." };
  }
  if (!isTenantWebsitePhoto(valid.contactPage.heroPhotoUrl, auth.tenantId, "contact-hero")) {
    return { success: false, error: "Upload the Contact page hero photo from this website's settings." };
  }

  // Validate slug uniqueness if subdomain differs from current live slug
  if (valid.subdomain !== auth.tenantSlug) {
    const { data: existing, error: availabilityError } = await supabase
      .from("tenants")
      .select("id")
      .eq("slug", valid.subdomain)
      .neq("id", auth.tenantId)
      .maybeSingle();

    if (availabilityError) {
      return {
        success: false,
        error: "Could not verify website address availability. Please try again.",
      };
    }

    if (existing) {
      return {
        success: false,
        error:
          "This website address is already taken. Please choose another one.",
      };
    }
  }

  // a domain already connected stays. only a new or different one needs the plan feature
  if (valid.customDomain) {
    const { data: current } = await supabase.from("tenant_settings").select("custom_domain").eq("tenant_id", auth.tenantId).maybeSingle();
    if (current?.custom_domain !== valid.customDomain && !(await hasPlanFeature(auth.tenantId, "custom_domain_qr"))) {
      return { success: false, error: CUSTOM_DOMAIN_NOT_IN_PLAN };
    }
  }

  // 1. Commit live identity and branding to public.tenants
  const { error: tenantError } = await supabase
    .from("tenants")
    .update({
      name: valid.businessName,
      slug: valid.subdomain,
      brand_color: valid.mainColor,
      secondary_color: valid.secondaryColor,
      accent_color: valid.accentColor,
      address: valid.streetAddress,
      phone: valid.phoneNumber,
      timezone: normalizeIanaTimezone(valid.timeZone),
      ...(valid.logoUrl !== undefined
        ? { logo_url: valid.logoUrl || null }
        : {}),
    })
    .eq("id", auth.tenantId);

  if (tenantError) {
    return {
      success: false,
      error: dbErrorMessage("website.branding", tenantError, "The branding could not be updated."),
    };
  }

  // 2. Commit live website content, colors, hours, domain & SEO to public.tenant_settings
  const { error: settingsError } = await supabase
    .from("tenant_settings")
    .upsert(
      {
        tenant_id: auth.tenantId,
        display_name: valid.businessName,
        logo_initials: valid.logoInitials,
        tagline: valid.headline,
        headline: valid.headline,
        supporting_message: valid.supportingMessage,
        cover_photo_name: valid.coverPhotoName,
        cover_photo_url: valid.coverPhotoUrl || null,
        homepage_about_photo_url: valid.homepageAboutPhotoUrl ?? null,
        show_featured_services: valid.showFeaturedServices,
        ...(valid.reviewDisplay ? { review_display: valid.reviewDisplay } : {}),
        show_contact_details: valid.showContactDetails,
        business_category: valid.businessCategory,
        contact_page: valid.contactPage,
        business_email: valid.businessEmail,
        phone_number: valid.phoneNumber,
        about: valid.about,
        about_page: valid.aboutPage,
        instagram: valid.instagram,
        street_address: valid.streetAddress,
        city_province: valid.cityProvince,
        postal_code: valid.postalCode,
        hours_mon_fri: valid.hoursMonFri,
        hours_sat: valid.hoursSat,
        hours_sun: valid.hoursSun,
        time_zone: valid.timeZone,
        show_opening_hours: valid.showOpeningHours,
        typography: valid.typography,
        custom_domain: valid.customDomain || null,
        page_title: valid.pageTitle,
        meta_description: valid.metaDescription,
        allow_indexing: valid.allowIndexing,
        social_title: valid.socialTitle,
        social_description: valid.socialDescription,
        social_image_url: valid.socialImageUrl || null,
        social_image_name: valid.socialImageName || null,
        is_published: valid.isPublished,
        ...(valid.isPublished
          ? (() => {
              const publishedAt = new Date().toISOString();
              return { published_at: publishedAt, setup_completed_at: publishedAt, setup_dismissed_at: null };
            })()
          : {}),
        draft_settings: null,
      },
      { onConflict: "tenant_id" }
    );

  if (settingsError) {
    return {
      success: false,
      error: dbErrorMessage("website.publish", settingsError, "The settings could not be published."),
    };
  }

  revalidateWebsitePaths(valid.subdomain, auth.tenantSlug);

  return {
    success: true,
    message: "Your website settings have been published successfully.",
    data: { subdomain: valid.subdomain },
  };
}

/**
 * Discards working draft and reverts to published state.
 */
export async function discardWebsiteDraftAction(
  tenantIdParam?: string
): Promise<ActionResult> {
  const auth = await authenticateOwner(tenantIdParam);
  if (!auth.success) {
    if (auth.isDemo) {
      return {
        success: true,
        message: "Draft discarded (Demo mode).",
        isDemo: true,
      };
    }
    return { success: false, error: auth.error };
  }

  const supabase = await createClient();

  const { error } = await supabase
    .from("tenant_settings")
    .update({ draft_settings: null })
    .eq("tenant_id", auth.tenantId);

  if (error) {
    return {
      success: false,
      error: dbErrorMessage("website.discard", error, "The draft could not be discarded."),
    };
  }

  revalidateWebsitePaths(auth.tenantSlug);
  return { success: true, message: "Unpublished changes discarded." };
}

export async function checkTenantSubdomainAvailabilityAction(
  newSubdomain: string,
  tenantIdParam?: string,
): Promise<ActionResult<{ subdomain: string }>> {
  const parsed = subdomainSchema.safeParse(newSubdomain);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid website address.",
    };
  }

  const auth = await authenticateOwner(tenantIdParam);
  if (!auth.success) {
    if (auth.isDemo) {
      return {
        success: true,
        message: "Website address is available (Demo mode).",
        data: { subdomain: parsed.data },
        isDemo: true,
      };
    }
    return { success: false, error: auth.error };
  }

  const supabase = await createClient();
  const { data: existing, error } = await supabase
    .from("tenants")
    .select("id")
    .eq("slug", parsed.data)
    .neq("id", auth.tenantId)
    .maybeSingle();

  if (error) {
    return {
      success: false,
      error: "Could not verify website address availability. Please try again.",
    };
  }
  if (existing) {
    return {
      success: false,
      error: "This website address is already taken. Please choose another one.",
    };
  }

  return {
    success: true,
    message: "Website address is available.",
    data: { subdomain: parsed.data },
  };
}

/**
 * Checks DNS records (TXT ownership and CNAME/A routing) for a custom domain.
 */
export async function checkCustomDomainDnsAction(
  domain: string,
  tenantIdParam?: string
): Promise<
  ActionResult<{
    status: "active" | "pending_dns" | "error";
    recordsChecked: string[];
  }>
> {
  const parsed = customDomainSchema.safeParse(domain);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid domain name.",
    };
  }
  const targetDomain = parsed.data.toLowerCase();

  const auth = await authenticateOwner(tenantIdParam);
  if (!auth.success) {
    if (auth.isDemo) {
      return {
        success: true,
        message: "DNS check simulated (Demo mode).",
        data: { status: "pending_dns", recordsChecked: ["TXT", "CNAME"] },
        isDemo: true,
      };
    }
    return { success: false, error: auth.error };
  }
  if (!(await hasPlanFeature(auth.tenantId, "custom_domain_qr"))) {
    return { success: false, error: CUSTOM_DOMAIN_NOT_IN_PLAN };
  }

  const supabase = await createClient();

  const { data: currentSettings } = await supabase
    .from("tenant_settings")
    .select("custom_domain_token")
    .eq("tenant_id", auth.tenantId)
    .maybeSingle();

  const expectedToken =
    currentSettings?.custom_domain_token ||
    `fides-verify=${auth.tenantId.slice(0, 12)}`;

  let isTxtVerified = false;
  let isRoutingVerified = false;
  const recordsChecked: string[] = [];

  const resolveWithTimeout = async <R>(
    promise: Promise<R>,
    timeoutMs = 5000
  ): Promise<R | null> => {
    try {
      const timeoutPromise = new Promise<null>((_, reject) =>
        setTimeout(() => reject(new Error("DNS timeout")), timeoutMs)
      );
      return await Promise.race([promise, timeoutPromise]);
    } catch {
      return null;
    }
  };

  try {
    const txtRecords = await resolveWithTimeout(dns.resolveTxt(targetDomain));
    recordsChecked.push("TXT");
    if (txtRecords && Array.isArray(txtRecords)) {
      const flatTxt = txtRecords.flat().join(" ");
      if (
        flatTxt.includes("fides-site-verification=") ||
        flatTxt.includes("fides-verify=") ||
        (expectedToken && flatTxt.includes(expectedToken))
      ) {
        isTxtVerified = true;
      }
    }

    if (targetDomain.startsWith("www.")) {
      const cnames = await resolveWithTimeout(dns.resolveCname(targetDomain));
      recordsChecked.push("CNAME");
      if (
        cnames &&
        Array.isArray(cnames) &&
        cnames.some((c) => c.includes("fides.app"))
      ) {
        isRoutingVerified = true;
      }
    } else {
      const aRecords = await resolveWithTimeout(dns.resolve4(targetDomain));
      recordsChecked.push("A");
      if (aRecords && Array.isArray(aRecords) && aRecords.length > 0) {
        isRoutingVerified = true;
      }
    }
  } catch {
    // DNS lookup failure or propagation delay
  }

  const newStatus =
    isTxtVerified && isRoutingVerified ? "active" : "pending_dns";

  await supabase
    .from("tenant_settings")
    .upsert(
      {
        tenant_id: auth.tenantId,
        custom_domain: targetDomain,
        custom_domain_status: newStatus,
        custom_domain_token: expectedToken,
        custom_domain_last_checked_at: new Date().toISOString(),
      },
      { onConflict: "tenant_id" }
    );

  revalidateWebsitePaths(auth.tenantSlug);

  return {
    success: true,
    message:
      newStatus === "active"
        ? "Domain verified and connected!"
        : "DNS records pending propagation.",
    data: { status: newStatus, recordsChecked },
  };
}

/**
 * Handles tenant-isolated media uploads to Supabase Storage.
 */
export async function uploadTenantMediaAction(
  formData: FormData,
  tenantIdParam?: string
): Promise<ActionResult<{ url: string; filename: string }>> {
  const auth = await authenticateOwner(tenantIdParam);
  if (!auth.success) {
    if (auth.isDemo) {
      return {
        success: true,
        message: "Media upload simulated (Demo mode).",
        data: {
          url: "https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=600&q=80",
          filename: "uploaded-asset.jpg",
        },
        isDemo: true,
      };
    }
    return { success: false, error: auth.error };
  }

  const file = formData.get("file");
  if (!(file instanceof File)) return { success: false, error: "No file was uploaded." };

  const parsedAssetType = assetTypeSchema.safeParse(formData.get("assetType"));
  if (!parsedAssetType.success) return { success: false, error: "Invalid asset category." };

  const issue = validateWebsiteAsset(file, parsedAssetType.data);
  if (issue) return { success: false, error: issue };

  const result = await saveWebsiteAsset(await createClient(), auth.tenantId, parsedAssetType.data, file);
  return result.ok
    ? { success: true, message: "Image uploaded successfully.", data: result.value }
    : { success: false, error: result.error };
}
