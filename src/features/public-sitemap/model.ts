import type { MetadataRoute } from "next";

export type IndexableStorefront = { slug: string; updatedAt: string | null };

type StaticPage = { path: string; priority: number; changeFrequency: "monthly" | "yearly"; lastModified: Date };

/** sitemaps allow 50,000 urls per file; stay below it */
export const SITEMAP_URL_LIMIT = 50_000;

/** public pages every storefront has; all of them honor allow_indexing */
export const storefrontPaths = ["", "/services", "/about", "/contact"] as const;

export function buildSitemap(
  baseUrl: string,
  staticPages: readonly StaticPage[],
  storefronts: readonly IndexableStorefront[]
): MetadataRoute.Sitemap {
  const entries: MetadataRoute.Sitemap = staticPages.map((page) => ({
    url: `${baseUrl}${page.path}`,
    lastModified: page.lastModified,
    changeFrequency: page.changeFrequency,
    priority: page.priority,
  }));

  for (const storefront of storefronts) {
    const slug = encodeURIComponent(storefront.slug.trim().toLowerCase());
    if (!slug) continue;
    const lastModified = storefront.updatedAt ? new Date(storefront.updatedAt) : undefined;
    for (const path of storefrontPaths) {
      if (entries.length >= SITEMAP_URL_LIMIT) return entries;
      entries.push({
        url: `${baseUrl}/${slug}${path}`,
        lastModified,
        changeFrequency: "weekly",
        priority: path === "" ? 0.8 : 0.5,
      });
    }
  }
  return entries;
}
