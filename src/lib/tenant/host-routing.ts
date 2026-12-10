/** what the proxy does with a request that arrived on a business host (subdomain or custom domain) */
export type TenantHostRoute =
  | { kind: "rewrite"; path: string }
  | { kind: "pass" }
  | { kind: "platform" };

// shared by every host: api routes, the auth callback and next internals
const PASS_THROUGH = ["/api", "/auth", "/_next"] as const;

// platform pages with no business version; on a business host they go to the platform address
const PLATFORM_ONLY = [
  "/admin",
  "/account",
  "/application-update",
  "/help",
  "/invite",
  "/privacy",
  "/request-account",
  "/staff-access",
  "/staff-email-change",
  "/terms",
  "/unsubscribe",
  "/website-settings",
] as const;

function underPath(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/**
 * maps a path on `<slug>.fides.app` or a verified custom domain to the app's `/<slug>/...` routes.
 * paths that already start with the slug are left alone, so every existing in-app link keeps working.
 */
export function routeTenantHost(slug: string, pathname: string): TenantHostRoute {
  if (PASS_THROUGH.some((prefix) => underPath(pathname, prefix))) return { kind: "pass" };
  if (underPath(pathname, `/${slug}`)) return { kind: "pass" };
  if (PLATFORM_ONLY.some((prefix) => underPath(pathname, prefix))) return { kind: "platform" };
  // the old shared dashboard address
  const rest = pathname === "/tenant-dashboard" ? "/dashboard" : pathname;
  return { kind: "rewrite", path: rest === "/" ? `/${slug}` : `/${slug}${rest}` };
}
