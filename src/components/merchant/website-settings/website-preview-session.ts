import { z } from "zod";
import type { PreviewServiceItem } from "./types";
import type { StorefrontPreviewData } from "./storefront-preview-frame";

export const websitePreviewSessionKey = "fides.website-preview";

export const websitePreviewSessionSchema = z.object({
  slug: z.string().optional(),
  data: z.object({
    businessName: z.string(),
    subdomain: z.string(),
    headline: z.string(),
    supportingMessage: z.string(),
    coverPhotoUrl: z.string().optional(),
    about: z.string(),
    typography: z.string(),
    mainColor: z.string(),
    secondaryColor: z.string(),
    accentColor: z.string(),
    showFeaturedServices: z.boolean(),
  }),
  services: z.array(z.object({
    id: z.string(),
    name: z.string(),
    durationMinutes: z.number(),
    priceCents: z.number(),
    categoryName: z.string().nullish(),
    imageUrl: z.string().nullish(),
  })),
});

export function openWebsitePreview(
  data: StorefrontPreviewData,
  services: PreviewServiceItem[],
  slug?: string,
): boolean {
  const tab = window.open("", "_blank");
  if (!tab) return false;

  try {
    const snapshot = websitePreviewSessionSchema.parse({ data, services, slug });
    // keep the in-progress draft in this tab and disconnect it from the editor
    tab.opener = null;
    tab.sessionStorage.setItem(websitePreviewSessionKey, JSON.stringify(snapshot));
    tab.location.replace("/website-settings/preview");
    return true;
  } catch {
    tab.close();
    return false;
  }
}
