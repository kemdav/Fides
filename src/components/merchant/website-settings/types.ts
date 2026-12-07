import type { ReviewDisplay } from "@/lib/validations/review-display";
import type { AboutPageContent, ContactPageContent } from "@/lib/validations/website-settings";

export type ColorType = "main" | "secondary" | "accent";

export interface PreviewServiceItem {
  id: string;
  name: string;
  durationMinutes: number;
  priceCents: number;
  categoryName?: string | null;
  imageUrl?: string | null;
  featured?: boolean;
}

export type WebsitePreviewPage = "home" | "about" | "contact";

export interface WebsiteSettingsData {
  // Brand identity
  businessName: string;
  logoInitials: string;
  logoUrl?: string;
  typography: string;
  mainColor: string;
  secondaryColor: string;
  accentColor: string;

  // Homepage content
  headline: string;
  supportingMessage: string;
  coverPhotoName: string;
  coverPhotoUrl?: string;
  homepageAboutPhotoUrl?: string | null;
  showFeaturedServices: boolean;
  reviewDisplay?: ReviewDisplay;
  showContactDetails: boolean;

  // Business info & contact
  businessCategory: string;
  about: string;
  aboutPage?: AboutPageContent;
  contactPage?: ContactPageContent;
  businessEmail: string;
  phoneNumber: string;
  instagram: string;

  // Location & hours
  streetAddress: string;
  cityProvince: string;
  postalCode: string;
  hoursMonFri: string;
  hoursSat: string;
  hoursSun: string;
  timeZone: string;
  showOpeningHours: boolean;

  // Website address & domain
  subdomain: string;
  customDomain: string;
  isDomainVerified: boolean;
  isPublished: boolean;

  // Search & sharing
  pageTitle: string;
  metaDescription: string;
  allowIndexing: boolean;
  socialTitle: string;
  socialDescription: string;
  socialImageUrl?: string;
  socialImageName?: string;
}

export type VisibilityTransition = "going-offline" | "going-online" | "unchanged";

export function resolveVisibilityTransition(
  savedPublished: boolean,
  draftPublished: boolean,
): VisibilityTransition {
  if (savedPublished && !draftPublished) return "going-offline";
  if (!savedPublished && draftPublished) return "going-online";
  return "unchanged";
}

export const MAX_BRAND_INITIALS_LENGTH = 3;

export function deriveBrandInitials(businessName: string, fallback = "BV"): string {
  const parts = businessName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return fallback;
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

export function normalizeBrandInitials(raw: string): string {
  return raw.trim().replace(/\s+/g, "").toUpperCase().slice(0, MAX_BRAND_INITIALS_LENGTH);
}

export type ActiveTab =
  | "branding"
  | "contact-page"
  | "about-page"
  | "website-address"
  | "search-sharing";