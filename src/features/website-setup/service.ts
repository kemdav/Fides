import "server-only";
import { randomUUID } from "node:crypto";
import { hasPlanFeature } from "@/features/plans/limits";
import { publicEnv } from "@/lib/env";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { fail, ok, type ActionResult } from "@/lib/result";
import type { createClient } from "@/lib/supabase/server";
import { RESERVED_SUBDOMAINS } from "@/lib/tenant/constants";
import {
  ALLOWED_COVER_MIME_TYPES,
  ALLOWED_LOGO_MIME_TYPES,
  MAX_FILE_SIZES,
} from "@/lib/validations/website-settings";
import {
  computeSetupCompletion,
  deriveDefaultHeadline,
  deriveInitials,
  deriveVerificationState,
  extractSetupMeta,
  formatCityProvince,
  isTenantSetupAssetUrl,
  mapBusinessTypeToSetupCategory,
  mergeSetupDraft,
  normalizeIanaTimezone,
  normalizeSetupPhone,
  SETUP_SERVICE_REQUIRED,
  setupMediaExtension,
  stripSetupMeta,
  type WebsiteSetupAssetType,
  type WebsiteSetupBootstrap,
  type WebsiteSetupFields,
  type WebsiteSetupMeta,
  type WebsiteSetupState,
} from "./model";
import {
  commitPublishedWebsite,
  isSubdomainTaken,
  readTenantSetupSnapshot,
  setSetupCompletedAt,
  setSetupDismissedAt,
  uploadSetupMediaFile,
  upsertSetupDraft,
  type TenantSetupSnapshot,
} from "./queries";
import type { PublishSetupPayload, SaveSetupDraftPayload } from "./schema";

const CUSTOM_DOMAIN_NOT_IN_PLAN =
  "A custom domain is not part of your plan. Change plan under Subscription to use one.";
const BARE_HEADLINE_DEFAULT = "A little time for yourself.";
const BARE_CATEGORY_DEFAULT = "Beauty & wellness";

type ServerSupabase = Awaited<ReturnType<typeof createClient>>;

export type OwnerSetupAccess = {
  supabase: ServerSupabase;
  tenantId: string;
  userId: string;
};

/** website setup and publishing are restricted to the authenticated business owner */
export async function resolveOwnerSetupAccess(
  supabase: ServerSupabase,
  tenantId: string,
  options?: { allowSuspended?: boolean }
): Promise<OwnerSetupAccess | null> {
  const access = await resolveTenantAccess(supabase, tenantId, options);
  if (access?.role !== "owner") return null;
  return { supabase, tenantId: access.tenantId, userId: access.userId };
}

function buildLiveFields(snapshot: TenantSetupSnapshot): Partial<WebsiteSetupFields> {
  const { tenant, settings, application } = snapshot;
  const displayName = settings?.display_name?.trim() || tenant.name;
  const isUnpublishedBare = !settings || (settings.is_published !== true && !settings.setup_completed_at);
  const applicationCategory = application?.businessType
    ? mapBusinessTypeToSetupCategory(application.businessType)
    : null;
  const businessCategory =
    applicationCategory && isUnpublishedBare && (!settings?.business_category || settings.business_category === BARE_CATEGORY_DEFAULT)
      ? applicationCategory
      : settings?.business_category || applicationCategory || BARE_CATEGORY_DEFAULT;
  const rawHeadline = settings?.headline?.trim() || settings?.tagline?.trim() || "";
  const headline =
    isUnpublishedBare && (!rawHeadline || rawHeadline === BARE_HEADLINE_DEFAULT) && application?.businessType
      ? deriveDefaultHeadline(displayName, application.businessType)
      : rawHeadline || deriveDefaultHeadline(displayName, application?.businessType);
  const coverPhotoUrl = settings?.cover_photo_url || "";

  return {
    businessName: displayName,
    logoInitials: settings?.logo_initials || deriveInitials(displayName),
    logoUrl: tenant.logo_url || application?.logoUrl || "",
    typography: settings?.typography || "Ovo + Mulish",
    mainColor: tenant.brand_color || "#FFFFEB",
    secondaryColor: tenant.secondary_color || "#ADD8E6",
    accentColor: tenant.accent_color || "#C35000",
    headline,
    supportingMessage: settings?.supporting_message || "",
    coverPhotoName: coverPhotoUrl ? (settings?.cover_photo_name || "") : "",
    coverPhotoUrl,
    showFeaturedServices: settings?.show_featured_services ?? true,
    showContactDetails: settings?.show_contact_details ?? true,
    businessCategory,
    about: settings?.about || "",
    businessEmail: settings?.business_email || application?.email || "",
    phoneNumber: normalizeSetupPhone(settings?.phone_number || tenant.phone || application?.phone || ""),
    instagram: settings?.instagram || "",
    streetAddress: settings?.street_address || tenant.address || application?.streetAddress || "",
    cityProvince: settings?.city_province || formatCityProvince(application?.city, application?.province),
    postalCode: settings?.postal_code || application?.zipCode || "",
    hoursMonFri: settings?.hours_mon_fri || "9:00 AM – 6:00 PM",
    hoursSat: settings?.hours_sat || "10:00 AM – 5:00 PM",
    hoursSun: settings?.hours_sun || "Closed",
    timeZone: settings?.time_zone || tenant.timezone || "Asia/Manila (UTC+08:00)",
    showOpeningHours: settings?.show_opening_hours ?? true,
    subdomain: tenant.slug,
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
}

function buildStateFromSnapshot(snapshot: TenantSetupSnapshot): {
  liveFields: Partial<WebsiteSetupFields>;
  mergedFields: Partial<WebsiteSetupFields>;
  meta: WebsiteSetupMeta;
  state: WebsiteSetupState;
} {
  const { tenant, settings, serviceCount } = snapshot;
  const liveFields = buildLiveFields(snapshot);
  const draftFields = stripSetupMeta(settings?.draft_settings);
  const meta = extractSetupMeta(settings?.draft_settings, tenant.slug);
  const mergedFields: Partial<WebsiteSetupFields> = draftFields
    ? { ...liveFields, ...draftFields }
    : liveFields;

  const published = settings?.is_published === true;
  const dismissedAt = settings?.setup_dismissed_at ?? meta.dismissedAt;
  const setupCompletedAt = settings?.setup_completed_at ?? (published ? (settings?.published_at ?? null) : null);
  const resolvedMeta: WebsiteSetupMeta = { ...meta, dismissedAt };
  const completion = computeSetupCompletion({
    logoUrl: mergedFields.logoUrl,
    logoInitials: mergedFields.logoInitials,
    typography: mergedFields.typography,
    mainColor: mergedFields.mainColor,
    secondaryColor: mergedFields.secondaryColor,
    accentColor: mergedFields.accentColor,
    headline: mergedFields.headline,
    coverPhotoUrl: mergedFields.coverPhotoUrl,
    businessEmail: mergedFields.businessEmail,
    phoneNumber: mergedFields.phoneNumber,
    subdomain: mergedFields.subdomain || tenant.slug,
    serviceCount,
  });

  const state: WebsiteSetupState = {
    tenantId: tenant.id,
    subdomain: mergedFields.subdomain || tenant.slug,
    published,
    hasLogo: completion.hasLogo,
    hasBrandColors: completion.hasBrandColors,
    hasHeadline: completion.hasHeadline,
    hasContact: completion.hasContact,
    hasCoverPhoto: completion.hasCoverPhoto,
    serviceCount,
    verification: deriveVerificationState(tenant.status),
    completion,
    publishedAt: published ? (settings?.published_at ?? null) : null,
    setupCompletedAt,
    step: resolvedMeta.step,
    confirmedSubdomain: resolvedMeta.confirmedSubdomain || tenant.slug,
    searchReviewed: resolvedMeta.searchReviewed,
    dismissedAt,
  };

  return { liveFields, mergedFields, meta: resolvedMeta, state };
}

export async function getWebsiteSetupState(
  supabase: ServerSupabase,
  tenantId: string
): Promise<ActionResult<WebsiteSetupState>> {
  const access = await resolveOwnerSetupAccess(supabase, tenantId, { allowSuspended: true });
  if (!access) return fail("FORBIDDEN", "Only the business owner can view website setup state.");

  const snapshot = await readTenantSetupSnapshot(access.supabase, access.tenantId);
  if (!snapshot) return fail("NOT_FOUND", "Business workspace not found.");

  return ok(buildStateFromSnapshot(snapshot).state);
}

export async function loadWebsiteSetupBootstrap(
  supabase: ServerSupabase,
  tenantId: string
): Promise<ActionResult<WebsiteSetupBootstrap>> {
  const access = await resolveOwnerSetupAccess(supabase, tenantId, { allowSuspended: true });
  if (!access) return fail("FORBIDDEN", "Only the business owner can open website setup.");

  const snapshot = await readTenantSetupSnapshot(access.supabase, access.tenantId);
  if (!snapshot) return fail("NOT_FOUND", "Business workspace not found.");

  const { mergedFields, meta, state } = buildStateFromSnapshot(snapshot);
  return ok({
    tenantId: snapshot.tenant.id,
    slug: snapshot.tenant.slug,
    published: state.published,
    verification: state.verification,
    services: snapshot.services,
    serviceCount: snapshot.serviceCount,
    initialFields: mergedFields,
    meta: {
      ...meta,
      confirmedSubdomain: meta.confirmedSubdomain || snapshot.tenant.slug,
    },
    state,
  });
}

export async function checkSubdomainAvailability(
  supabase: ServerSupabase,
  tenantId: string,
  subdomain: string
): Promise<ActionResult<{ subdomain: string; available: boolean; reason?: string }>> {
  const access = await resolveOwnerSetupAccess(supabase, tenantId, { allowSuspended: true });
  if (!access) return fail("FORBIDDEN", "Only the business owner can check website addresses.");

  if (RESERVED_SUBDOMAINS.has(subdomain)) {
    return ok({ subdomain, available: false, reason: "This website address is reserved by Fides." });
  }

  const taken = await isSubdomainTaken(access.supabase, access.tenantId, subdomain);
  if (taken) {
    return ok({
      subdomain,
      available: false,
      reason: "This website address is already taken. Try another.",
    });
  }
  return ok({ subdomain, available: true });
}

export async function saveWebsiteSetupDraft(
  supabase: ServerSupabase,
  input: SaveSetupDraftPayload
): Promise<ActionResult<{ savedAt: string }>> {
  const access = await resolveOwnerSetupAccess(supabase, input.tenantId);
  if (!access) return fail("FORBIDDEN", "Only the business owner can save website drafts.");

  const snapshot = await readTenantSetupSnapshot(access.supabase, access.tenantId);
  if (!snapshot) return fail("NOT_FOUND", "Business workspace not found.");

  const previousMeta = extractSetupMeta(snapshot.settings?.draft_settings, snapshot.tenant.slug);
  const draftPayload = mergeSetupDraft(input.data, {
    step: input.step as WebsiteSetupMeta["step"],
    confirmedSubdomain: input.confirmedSubdomain || snapshot.tenant.slug,
    searchReviewed: input.searchReviewed,
    dismissedAt: previousMeta.dismissedAt,
  });

  await upsertSetupDraft(access.supabase, access.tenantId, draftPayload);
  return ok({ savedAt: new Date().toISOString() });
}

export async function uploadWebsiteSetupMedia(
  supabase: ServerSupabase,
  tenantId: string,
  assetType: WebsiteSetupAssetType,
  file: File
): Promise<ActionResult<{ url: string; filename: string }>> {
  const access = await resolveOwnerSetupAccess(supabase, tenantId);
  if (!access) return fail("FORBIDDEN", "Only the business owner can upload website media.");

  const allowed = assetType === "logo" ? ALLOWED_LOGO_MIME_TYPES : ALLOWED_COVER_MIME_TYPES;
  if (!allowed.has(file.type)) {
    return fail(
      "VALIDATION",
      assetType === "logo"
        ? "Choose a PNG, JPEG, WebP, or SVG logo."
        : "Choose a PNG, JPEG, or WebP cover photo."
    );
  }
  if (file.size <= 0 || file.size > MAX_FILE_SIZES[assetType]) {
    return fail("VALIDATION", `Choose a file up to ${MAX_FILE_SIZES[assetType] / (1024 * 1024)} MB.`);
  }

  const ext = setupMediaExtension(file.type);
  if (!ext) return fail("VALIDATION", "Unsupported image file type.");

  // matches pr #65 storage layout (${tenantId}/${assetType}/${uuid}.${ext})
  const storagePath = `${access.tenantId}/${assetType}/${randomUUID()}.${ext}`;
  const url = await uploadSetupMediaFile(access.supabase, storagePath, file);
  return ok({ url, filename: file.name.slice(0, 100) });
}

export async function publishWebsiteSetup(
  supabase: ServerSupabase,
  input: PublishSetupPayload
): Promise<ActionResult<{ subdomain: string; previousSlug: string; publishedAt: string }>> {
  const access = await resolveOwnerSetupAccess(supabase, input.tenantId, { allowSuspended: true });
  if (!access) return fail("FORBIDDEN", "Only the business owner can publish the website.");

  const snapshot = await readTenantSetupSnapshot(access.supabase, access.tenantId);
  if (!snapshot) return fail("NOT_FOUND", "Business workspace not found.");

  const verification = deriveVerificationState(snapshot.tenant.status);
  if (verification === "suspended") {
    return fail("FORBIDDEN", "Publishing is suspended for this workspace.");
  }
  if (verification === "pending") {
    return fail("INVALID_STATE", "Complete business verification before publishing.");
  }
  if (snapshot.serviceCount < 1) {
    return fail("INVALID_STATE", SETUP_SERVICE_REQUIRED);
  }

  const valid = input.data;
  if (
    valid.coverPhotoUrl !== (snapshot.settings?.cover_photo_url ?? "") &&
    !isTenantSetupAssetUrl(valid.coverPhotoUrl, publicEnv.supabaseUrl, access.tenantId, "cover")
  ) {
    return fail("VALIDATION", "Upload the homepage cover photo from this website setup wizard.");
  }
  if (
    valid.logoUrl &&
    valid.logoUrl !== (snapshot.tenant.logo_url ?? "") &&
    valid.logoUrl !== (snapshot.application?.logoUrl ?? "") &&
    !isTenantSetupAssetUrl(valid.logoUrl, publicEnv.supabaseUrl, access.tenantId, "logo")
  ) {
    return fail("VALIDATION", "Upload the business logo from this website setup wizard.");
  }
  if (
    valid.socialImageUrl &&
    valid.socialImageUrl !== (snapshot.settings?.social_image_url ?? "") &&
    !isTenantSetupAssetUrl(valid.socialImageUrl, publicEnv.supabaseUrl, access.tenantId, "social") &&
    !isTenantSetupAssetUrl(valid.socialImageUrl, publicEnv.supabaseUrl, access.tenantId, "cover") &&
    !isTenantSetupAssetUrl(valid.socialImageUrl, publicEnv.supabaseUrl, access.tenantId, "logo")
  ) {
    return fail("VALIDATION", "Upload the social sharing image from this website's settings.");
  }
  if (valid.customDomain && snapshot.settings?.custom_domain !== valid.customDomain) {
    if (!(await hasPlanFeature(access.tenantId, "custom_domain_qr"))) {
      return fail("FORBIDDEN", CUSTOM_DOMAIN_NOT_IN_PLAN);
    }
  }
  if (valid.subdomain !== snapshot.tenant.slug) {
    const taken = await isSubdomainTaken(access.supabase, access.tenantId, valid.subdomain);
    if (taken) {
      return fail("CONFLICT", "This website address is already taken. Please choose another one.");
    }
  }

  const publishedAt = new Date().toISOString();
  const normalizedPhone = normalizeSetupPhone(valid.phoneNumber);

  await commitPublishedWebsite(
    access.supabase,
    access.tenantId,
    {
      name: valid.businessName,
      slug: valid.subdomain,
      logo_url: valid.logoUrl || null,
      brand_color: valid.mainColor,
      secondary_color: valid.secondaryColor,
      accent_color: valid.accentColor,
      address: valid.streetAddress || null,
      phone: normalizedPhone || null,
      timezone: normalizeIanaTimezone(valid.timeZone),
    },
    {
      tenant_id: access.tenantId,
      display_name: valid.businessName,
      logo_initials: valid.logoInitials || deriveInitials(valid.businessName) || null,
      typography: valid.typography,
      headline: valid.headline,
      tagline: valid.headline,
      supporting_message: valid.supportingMessage,
      cover_photo_name: valid.coverPhotoName,
      cover_photo_url: valid.coverPhotoUrl || null,
      show_featured_services: valid.showFeaturedServices,
      show_contact_details: valid.showContactDetails,
      business_category: valid.businessCategory,
      about: valid.about,
      business_email: valid.businessEmail,
      phone_number: normalizedPhone,
      instagram: valid.instagram,
      street_address: valid.streetAddress,
      city_province: valid.cityProvince,
      postal_code: valid.postalCode,
      hours_mon_fri: valid.hoursMonFri,
      hours_sat: valid.hoursSat,
      hours_sun: valid.hoursSun,
      time_zone: valid.timeZone,
      show_opening_hours: valid.showOpeningHours,
      custom_domain: valid.customDomain || null,
      page_title: valid.pageTitle,
      meta_description: valid.metaDescription,
      allow_indexing: valid.allowIndexing,
      social_title: valid.socialTitle,
      social_description: valid.socialDescription,
      social_image_url: valid.socialImageUrl || null,
      social_image_name: valid.socialImageName || null,
      is_published: true,
      published_at: publishedAt,
      setup_completed_at: publishedAt,
      setup_dismissed_at: null,
      draft_settings: null,
    }
  );

  return ok({ subdomain: valid.subdomain, previousSlug: snapshot.tenant.slug, publishedAt });
}

export async function dismissWebsiteSetup(
  supabase: ServerSupabase,
  tenantId: string
): Promise<ActionResult<{ slug: string; dismissedAt: string }>> {
  const access = await resolveOwnerSetupAccess(supabase, tenantId);
  if (!access) return fail("FORBIDDEN", "Only the business owner can dismiss website setup.");

  const snapshot = await readTenantSetupSnapshot(access.supabase, access.tenantId);
  if (!snapshot) return fail("NOT_FOUND", "Business workspace not found.");

  const dismissedAt = new Date().toISOString();
  await setSetupDismissedAt(access.supabase, access.tenantId, dismissedAt);

  return ok({ slug: snapshot.tenant.slug, dismissedAt });
}

export async function markWebsiteSetupComplete(
  supabase: ServerSupabase,
  tenantId: string
): Promise<ActionResult<{ slug: string; setupCompletedAt: string }>> {
  const access = await resolveOwnerSetupAccess(supabase, tenantId);
  if (!access) return fail("FORBIDDEN", "Only the business owner can mark website setup complete.");

  const snapshot = await readTenantSetupSnapshot(access.supabase, access.tenantId);
  if (!snapshot) return fail("NOT_FOUND", "Business workspace not found.");

  const setupCompletedAt = new Date().toISOString();
  await setSetupCompletedAt(access.supabase, access.tenantId, setupCompletedAt);

  return ok({ slug: snapshot.tenant.slug, setupCompletedAt });
}
