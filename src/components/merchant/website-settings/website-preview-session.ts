import { z } from "zod";
import { reviewListSchema } from "@/components/reviews/review-data";
import type { Review } from "@/components/reviews/review-data";
import { reviewDisplaySchema } from "@/lib/validations/review-display";
import { aboutPageSchema, contactPageSchema } from "@/lib/validations/website-settings";
import type { PreviewServiceItem, WebsitePreviewPage, WebsiteSettingsData } from "./types";

export const websitePreviewSessionKey = "fides.website-preview";

export const websitePreviewSessionSchema = z.object({
  page: z.enum(["home", "about", "contact"]).default("home"),
  slug: z.string().optional(),
  data: z.object({
    businessName: z.string(),
    subdomain: z.string(),
    headline: z.string(),
    supportingMessage: z.string(),
    coverPhotoUrl: z.string().optional(),
    homepageAboutPhotoUrl: z.string().nullish(),
    about: z.string(),
    typography: z.string(),
    mainColor: z.string(),
    secondaryColor: z.string(),
    accentColor: z.string(),
    showFeaturedServices: z.boolean(),
    reviewDisplay: reviewDisplaySchema.optional(),
    businessEmail: z.string().default(""),
    phoneNumber: z.string().default(""),
    streetAddress: z.string().default(""),
    cityProvince: z.string().default(""),
    postalCode: z.string().default(""),
    hoursMonFri: z.string().default(""),
    hoursSat: z.string().default(""),
    hoursSun: z.string().default(""),
    showOpeningHours: z.boolean().default(true),
    contactPage: contactPageSchema.optional(),
  }),
  aboutPage: z.object({
    content: aboutPageSchema.optional(),
    logoUrl: z.string().optional(),
    logoInitials: z.string().optional(),
    address: z.string(),
    phone: z.string(),
    hoursMonFri: z.string(),
    hoursSat: z.string(),
    hoursSun: z.string(),
    showOpeningHours: z.boolean(),
  }).optional(),
  reviews: reviewListSchema.optional(),
  services: z.array(z.object({
    id: z.string(),
    name: z.string(),
    durationMinutes: z.number(),
    priceCents: z.number(),
    categoryName: z.string().nullish(),
    imageUrl: z.string().nullish(),
  })),
});

export type WebsitePreviewSnapshot = z.infer<typeof websitePreviewSessionSchema>;

export const websitePreviewMessage = {
  ready: "fides.website-preview.ready",
  snapshot: "fides.website-preview.snapshot",
  size: "fides.website-preview.size",
} as const;

export const websitePreviewSizeSchema = z.object({
  type: z.literal(websitePreviewMessage.size),
  height: z.number().positive(),
});

export const websitePreviewMessageSchema = z.object({
  type: z.literal(websitePreviewMessage.snapshot),
  snapshot: websitePreviewSessionSchema,
});

export function createWebsitePreviewSnapshot(
  data: WebsiteSettingsData,
  services: PreviewServiceItem[],
  reviews: Review[] | undefined,
  slug?: string,
  page: WebsitePreviewPage = "home",
): WebsitePreviewSnapshot {
  return {
    page,
    data,
    services,
    reviews: page === "home" ? reviews : undefined,
    slug,
    aboutPage: page === "about" ? {
      content: data.aboutPage,
      logoUrl: data.logoUrl,
      logoInitials: data.logoInitials,
      address: [data.streetAddress, data.cityProvince, data.postalCode].filter(Boolean).join(", "),
      phone: data.phoneNumber,
      hoursMonFri: data.hoursMonFri,
      hoursSat: data.hoursSat,
      hoursSun: data.hoursSun,
      showOpeningHours: data.showOpeningHours,
    } : undefined,
  };
}

export function openWebsitePreview(
  data: WebsiteSettingsData,
  services: PreviewServiceItem[],
  reviews: Review[],
  slug?: string,
  page: WebsitePreviewPage = "home",
): boolean {
  let tab: Window | null = null;
  try {
    tab = window.open("", "_blank");
    if (!tab) return false;
    const snapshot = websitePreviewSessionSchema.parse(createWebsitePreviewSnapshot(data, services, reviews, slug, page));
    // keep the in-progress draft in this tab and disconnect it from the editor
    tab.opener = null;
    tab.sessionStorage.setItem(websitePreviewSessionKey, JSON.stringify(snapshot));
    tab.location.replace("/website-settings/preview");
    return true;
  } catch {
    tab?.close();
    return false;
  }
}
