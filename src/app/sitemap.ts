import type { MetadataRoute } from "next";
import { buildSitemap } from "@/features/public-sitemap/model";
import { indexableStorefronts } from "@/features/public-sitemap/service";
import { baseUrl } from "@/lib/landing-seo";
import { legalUpdatedIso } from "@/lib/legal/types";

// storefronts are published and unpublished often; refresh hourly
export const revalidate = 3600;

const legalModified = new Date(legalUpdatedIso);

const staticPages = [
  { path: "", priority: 1, changeFrequency: "monthly", lastModified: new Date() },
  { path: "/contact", priority: 0.6, changeFrequency: "yearly", lastModified: legalModified },
  { path: "/help", priority: 0.6, changeFrequency: "monthly", lastModified: legalModified },
  { path: "/privacy", priority: 0.3, changeFrequency: "yearly", lastModified: legalModified },
  { path: "/terms", priority: 0.3, changeFrequency: "yearly", lastModified: legalModified },
] as const;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return buildSitemap(baseUrl, staticPages, await indexableStorefronts());
}
