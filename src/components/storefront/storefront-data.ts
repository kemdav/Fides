// ---------------------------------------------------------------------------
// Shared demo data for the customer-facing storefront.
// In production these would be fetched from the database for the resolved
// tenant. For now we use static data matching the Figma design.
// ---------------------------------------------------------------------------

export const BUSINESS_NAME = "Bella Vita";

/**
 * Builds tenant-scoped navigation links.
 * All hrefs are prefixed with `/<slug>` so they resolve correctly under the
 * dynamic `[slug]` route segment.
 */
export function getStorefrontNav(slug: string) {
  const base = `/${slug}`;
  return [
    { label: "Home", href: base },
    { label: "Services", href: `${base}/services` },
    { label: "About", href: `${base}/about` },
  ];
}
