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


/**
 * Optional add-ons offered during booking.
 * Demo data until add-ons are wired to the storefront data layer.
 */
export const BOOKING_ADDONS = [
  {
    id: "addon-deep-conditioning",
    name: "Deep conditioning treatment",
    description: "Intensive moisture mask to restore softness and shine.",
    durationMinutes: 15,
    priceCents: 45000,
    linkedServiceIds: [] as string[],
  },
  {
    id: "addon-scalp-massage",
    name: "Scalp massage",
    description: "Relaxing massage to ease tension and boost circulation.",
    durationMinutes: 10,
    priceCents: 30000,
    linkedServiceIds: [] as string[],
  },
  {
    id: "addon-blowout",
    name: "Blowout & styling",
    description: "Finish your visit with a smooth, polished blowout.",
    durationMinutes: 20,
    priceCents: 50000,
    linkedServiceIds: [] as string[],
  },
];
