import { PLATFORM_DOMAIN, RESERVED_SUBDOMAINS } from "./constants.ts";

/** Result of resolving an incoming request host to a tenant. */
export interface TenantResolution {
  /** Tenant subdomain slug, or `null` when the request targets the platform. */
  slug: string | null;
  /** Lower-cased hostname without the port. */
  hostname: string;
  /** True when the request targets a platform surface (not a tenant site). */
  isPlatformHost: boolean;
  /** a host outside the platform domain that may be a business's verified custom domain */
  customDomain: string | null;
}

const DOMAIN_PATTERN = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

const IPV4_PATTERN = /^\d{1,3}(?:\.\d{1,3}){3}$/;

/** Strips the port and lower-cases a hostname (IPv6 hosts are returned as-is). */
function normalizeHost(host: string): string {
  const withoutPort = host.replace(/:\d+$/, "");
  return withoutPort.toLowerCase();
}

/**
 * Resolves the active tenant from a request `Host` header.
 *
 * - `fides.app` and `www.fides.app` -> platform host (no tenant).
 * - `<slug>.fides.app`             -> tenant `slug` (`<slug>.localhost` locally).
 * - `localhost` / IP addresses     -> platform host (local development).
 * - any other valid domain          -> `customDomain`, which the proxy looks up against verified custom domains.
 */
export function resolveTenantFromHostname(host: string): TenantResolution {
  const hostname = normalizeHost(host);
  const rootDomain = normalizeHost(PLATFORM_DOMAIN);
  const platform = { slug: null, hostname, isPlatformHost: true, customDomain: null };

  if (!hostname) return platform;

  const isLocalHost = hostname === "localhost" || IPV4_PATTERN.test(hostname);
  if (isLocalHost) return platform;

  if (hostname === rootDomain || hostname === `www.${rootDomain}`) return platform;

  if (hostname.endsWith(`.${rootDomain}`)) {
    const slug = hostname.slice(0, -(rootDomain.length + 1));

    // Nested subdomains, empty slugs, and reserved names are platform hosts.
    if (!slug || slug.includes(".") || RESERVED_SUBDOMAINS.has(slug)) return platform;

    return { slug, hostname, isPlatformHost: false, customDomain: null };
  }

  return { slug: null, hostname, isPlatformHost: false, customDomain: DOMAIN_PATTERN.test(hostname) ? hostname : null };
}
