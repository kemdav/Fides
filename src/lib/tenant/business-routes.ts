// the public pages under a business. the customer portal and the dashboard keep their own in-page not-found screens
const PAGES = new Set(["", "about", "book", "contact", "forgot-password", "login", "register", "services", "suspended"]);
const AREAS = new Set(["customer", "dashboard"]);

/**
 * whether a path under `/<slug>` is a page that exists, so the business layout can answer a real 404 for anything else.
 * keep in step with the folders in `src/app/(site)/[slug]` (a test checks this).
 */
export function isKnownBusinessPath(slug: string, pathname: string): boolean {
  const path = pathname.replace(/\/+$/, "");
  const prefix = `/${slug}`;
  if (path !== prefix && !path.startsWith(`${prefix}/`)) return false;
  const [section = "", ...rest] = path.slice(prefix.length + 1).split("/");
  if (AREAS.has(section)) return true;
  if (section === "booking") return rest.length === 1 && rest[0] !== "";
  return PAGES.has(section) && rest.length === 0;
}
