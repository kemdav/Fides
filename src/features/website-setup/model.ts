// shared by the website setup wizard and server code. no server imports here.
import {
  ALLOWED_COVER_MIME_TYPES,
  ALLOWED_LOGO_MIME_TYPES,
  MAX_FILE_SIZES,
} from "../../lib/validations/website-settings.ts";
import { isWebsitePhone, normalizeWebsitePhone, WEBSITE_PHONE_MAX_DIGITS, WEBSITE_PHONE_PREFIX } from "../../lib/website-phone.ts";

export type WebsiteSetupStep = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type WebsiteVerificationState = "ready" | "pending" | "suspended";
export type WebsiteSetupAssetType = "logo" | "cover";

export const SETUP_COVER_PHOTO_REQUIRED = "Upload a homepage cover photo before publishing.";
export const SETUP_SERVICE_REQUIRED = "Add at least one active service before publishing.";
export const SETUP_PHONE_ERROR = "Enter +63 followed by up to 10 digits.";
export const SETUP_PHONE_PREFIX = WEBSITE_PHONE_PREFIX;
export const SETUP_PHONE_MAX_DIGITS = WEBSITE_PHONE_MAX_DIGITS;

export type WebsiteSetupMeta = {
  step: WebsiteSetupStep;
  confirmedSubdomain: string;
  searchReviewed: boolean;
  dismissedAt: string | null;
};

export type WebsiteSetupFields = {
  businessName: string;
  logoUrl?: string;
  logoInitials: string;
  typography: string;
  mainColor: string;
  secondaryColor: string;
  accentColor: string;
  headline: string;
  supportingMessage: string;
  coverPhotoName: string;
  coverPhotoUrl?: string;
  showFeaturedServices: boolean;
  showContactDetails: boolean;
  businessCategory: string;
  about: string;
  businessEmail: string;
  phoneNumber: string;
  instagram: string;
  streetAddress: string;
  cityProvince: string;
  postalCode: string;
  hoursMonFri: string;
  hoursSat: string;
  hoursSun: string;
  timeZone: string;
  showOpeningHours: boolean;
  subdomain: string;
  customDomain: string;
  isDomainVerified: boolean;
  pageTitle: string;
  metaDescription: string;
  allowIndexing: boolean;
  socialTitle: string;
  socialDescription: string;
  socialImageUrl?: string;
  socialImageName?: string;
};

export type WebsiteSetupCompletion = {
  hasLogo: boolean;
  hasBrandColors: boolean;
  hasHeadline: boolean;
  hasContact: boolean;
  hasCoverPhoto: boolean;
  hasSubdomain: boolean;
  hasServices: boolean;
  requiredComplete: boolean;
  requiredCount: number;
  requiredTotal: number;
  percent: number;
};

export type WebsiteSetupState = {
  tenantId: string;
  subdomain: string;
  published: boolean;
  hasLogo: boolean;
  hasBrandColors: boolean;
  hasHeadline: boolean;
  hasContact: boolean;
  hasCoverPhoto: boolean;
  serviceCount: number;
  verification: WebsiteVerificationState;
  completion: WebsiteSetupCompletion;
  publishedAt: string | null;
  setupCompletedAt: string | null;
  step: WebsiteSetupStep;
  confirmedSubdomain: string;
  searchReviewed: boolean;
  dismissedAt: string | null;
};

export type ApplicationSetupPrefill = {
  email: string | null;
  phone: string | null;
  businessType: string | null;
  streetAddress: string | null;
  city: string | null;
  province: string | null;
  zipCode: string | null;
  logoUrl: string | null;
};

export type WebsiteSetupPreviewService = {
  id: string;
  name: string;
  durationMinutes: number;
  priceCents: number;
};

export type WebsiteSetupBootstrap = {
  tenantId: string;
  slug: string;
  published: boolean;
  verification: WebsiteVerificationState;
  services: WebsiteSetupPreviewService[];
  serviceCount: number;
  initialFields: Partial<WebsiteSetupFields>;
  meta: WebsiteSetupMeta;
  state: WebsiteSetupState;
};

const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;

/** maps tenant status to the setup wizard verification banner state */
export function deriveVerificationState(tenantStatus: string | null | undefined): WebsiteVerificationState {
  if (tenantStatus === "active") return "ready";
  if (tenantStatus === "suspended" || tenantStatus === "archived") return "suspended";
  return "pending";
}

/** aligned with shared website-phone rules (+63 followed by up to 10 digits) */
export const isSetupPhone = isWebsitePhone;

/** normalizes legacy philippine phone input into canonical +63 form */
export const normalizeSetupPhone = normalizeWebsitePhone;

export function normalizeIanaTimezone(raw: string | null | undefined): string {
  const candidate = (raw ?? "").trim().split(/\s+/)[0] || "Asia/Manila";
  try {
    Intl.DateTimeFormat(undefined, { timeZone: candidate });
    return candidate;
  } catch {
    return "Asia/Manila";
  }
}

export function deriveInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

export function validateSetupMediaFile(
  file: { type: string; size: number },
  assetType: WebsiteSetupAssetType
): string | null {
  const allowed = assetType === "logo" ? ALLOWED_LOGO_MIME_TYPES : ALLOWED_COVER_MIME_TYPES;
  if (!allowed.has(file.type)) {
    return assetType === "logo"
      ? "Choose a PNG, JPEG, WebP, or SVG logo."
      : "Choose a PNG, JPEG, or WebP cover photo.";
  }
  if (file.size <= 0) {
    return "Choose an image file that is not empty.";
  }
  if (file.size > MAX_FILE_SIZES[assetType]) {
    return `Choose a file up to ${MAX_FILE_SIZES[assetType] / (1024 * 1024)} MB.`;
  }
  return null;
}

export function setupMediaExtension(mimeType: string): string | null {
  switch (mimeType) {
    case "image/png":
      return "png";
    case "image/jpeg":
      return "jpg";
    case "image/webp":
      return "webp";
    case "image/svg+xml":
      return "svg";
    default:
      return null;
  }
}

export function mapBusinessTypeToSetupCategory(businessType: string | null | undefined): string {
  const normalized = (businessType ?? "").trim().toLowerCase();
  if (!normalized) return "Beauty & wellness";
  if (/(salon|spa|barber|beauty|aesthetic|massage|tattoo|dermatolog|laser|nail|hair)/.test(normalized)) {
    return "Beauty & wellness";
  }
  if (/(dental|medical|diagnostic|clinic|therapy|consultation|health)/.test(normalized)) {
    return "Healthcare";
  }
  if (/(fitness|training|gym|yoga|pilates)/.test(normalized)) {
    return "Fitness";
  }
  if (
    /(consult|corporate|digital|bpo|\bit\b|agency|travel|tour|logistics|courier|transport|manpower|staffing|cleaning|security|catering|event|repair|maintenance|hvac|construction|engineering)/.test(
      normalized
    )
  ) {
    return "Professional services";
  }
  return "Other";
}

export function deriveDefaultHeadline(businessName: string, businessType?: string | null): string {
  const name = businessName.trim();
  switch (mapBusinessTypeToSetupCategory(businessType)) {
    case "Beauty & wellness":
      return "A little time for yourself.";
    case "Healthcare":
      return "Trusted care, easy to book online.";
    case "Fitness":
      return "Book your next session in seconds.";
    case "Professional services":
      return name ? `Book your appointment with ${name}.` : "Book your appointment online.";
    default:
      return name ? `Book your next visit with ${name}.` : "Book your next visit online.";
  }
}

export function formatCityProvince(city?: string | null, province?: string | null): string {
  const parts = [city?.trim() ?? "", province?.trim() ?? ""].filter(Boolean);
  if (parts.length === 2 && parts[0].toLowerCase() === parts[1].toLowerCase()) return parts[0];
  return parts.join(", ");
}

export function isTenantSetupAssetUrl(
  url: string,
  supabaseUrl: string,
  tenantId: string,
  assetType: WebsiteSetupAssetType | "social"
): boolean {
  try {
    const parsed = new URL(url);
    const storageRoot = new URL(supabaseUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    if (parsed.origin !== storageRoot.origin) return false;
    const prefix = `/storage/v1/object/public/tenant-assets/${tenantId}/${assetType}/`;
    if (!parsed.pathname.startsWith(prefix)) return false;
    const filename = parsed.pathname.slice(prefix.length);
    if (!filename || filename.includes("/") || filename.includes("..")) return false;
    const allowed = assetType === "logo" ? /^[a-zA-Z0-9._-]+\.(?:jpg|jpeg|png|webp|svg)$/i : /^[a-zA-Z0-9._-]+\.(?:jpg|jpeg|png|webp)$/i;
    return allowed.test(filename);
  } catch {
    return false;
  }
}

function toSetupStep(value: unknown): WebsiteSetupStep {
  if (typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 6) {
    return value as WebsiteSetupStep;
  }
  return 0;
}

export function extractSetupMeta(draftSettings: unknown, fallbackSubdomain = ""): WebsiteSetupMeta {
  if (!draftSettings || typeof draftSettings !== "object" || Array.isArray(draftSettings)) {
    return { step: 0, confirmedSubdomain: fallbackSubdomain, searchReviewed: false, dismissedAt: null };
  }
  const raw = (draftSettings as Record<string, unknown>)._setup;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { step: 0, confirmedSubdomain: fallbackSubdomain, searchReviewed: false, dismissedAt: null };
  }
  const meta = raw as Record<string, unknown>;
  const confirmed = typeof meta.confirmedSubdomain === "string" ? meta.confirmedSubdomain.trim().toLowerCase() : fallbackSubdomain;
  return {
    step: toSetupStep(meta.step),
    confirmedSubdomain: confirmed,
    searchReviewed: meta.searchReviewed === true,
    dismissedAt: typeof meta.dismissedAt === "string" && meta.dismissedAt.trim() ? meta.dismissedAt : null,
  };
}

export function stripSetupMeta(draftSettings: unknown): Partial<WebsiteSetupFields> | null {
  if (!draftSettings || typeof draftSettings !== "object" || Array.isArray(draftSettings)) return null;
  const copy: Record<string, unknown> = { ...(draftSettings as Record<string, unknown>) };
  delete copy._setup;
  return Object.keys(copy).length > 0 ? copy : null;
}

export function mergeSetupDraft(
  fields: Partial<WebsiteSetupFields>,
  meta: WebsiteSetupMeta
): Record<string, unknown> {
  return {
    ...fields,
    _setup: {
      step: meta.step,
      confirmedSubdomain: meta.confirmedSubdomain.trim().toLowerCase(),
      searchReviewed: meta.searchReviewed,
      dismissedAt: meta.dismissedAt,
    },
  };
}

export function computeSetupCompletion(input: {
  logoUrl?: string | null;
  logoInitials?: string | null;
  typography?: string | null;
  mainColor?: string | null;
  secondaryColor?: string | null;
  accentColor?: string | null;
  headline?: string | null;
  coverPhotoUrl?: string | null;
  businessEmail?: string | null;
  phoneNumber?: string | null;
  subdomain?: string | null;
  serviceCount: number;
}): WebsiteSetupCompletion {
  const hasLogo = Boolean(input.logoUrl?.trim() || input.logoInitials?.trim());
  const hasBrandColors = Boolean(
    input.typography?.trim() &&
      HEX_COLOR.test(input.mainColor?.trim() ?? "") &&
      HEX_COLOR.test(input.secondaryColor?.trim() ?? "") &&
      HEX_COLOR.test(input.accentColor?.trim() ?? "")
  );
  const hasHeadline = Boolean(input.headline?.trim());
  const hasCoverPhoto = Boolean(input.coverPhotoUrl?.trim());
  const normalizedPhone = normalizeSetupPhone(input.phoneNumber ?? "");
  const hasContact = Boolean(
    input.businessEmail?.trim() &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.businessEmail.trim()) &&
      normalizedPhone.length > 0 &&
      isSetupPhone(normalizedPhone)
  );
  const hasSubdomain = Boolean(input.subdomain?.trim());
  const hasServices = input.serviceCount > 0;

  const checks = [hasLogo, hasBrandColors, hasHeadline, hasCoverPhoto, hasContact, hasSubdomain, hasServices];
  const requiredCount = checks.filter(Boolean).length;
  const requiredTotal = checks.length;
  return {
    hasLogo,
    hasBrandColors,
    hasHeadline,
    hasContact,
    hasCoverPhoto,
    hasSubdomain,
    hasServices,
    requiredComplete: requiredCount === requiredTotal,
    requiredCount,
    requiredTotal,
    percent: Math.round((requiredCount / requiredTotal) * 100),
  };
}
