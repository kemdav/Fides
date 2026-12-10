import "server-only";
import { z } from "zod";
import { publicEnv } from "@/lib/env";
import { logError } from "@/lib/log";
import { getAdminClient } from "@/lib/supabase/admin";
import { domainVerificationToken, shouldDropDomain } from "@/lib/tenant/domain-dns";
import { isWorkspaceSlug } from "@/lib/tenant/login-path";
import { checkDomainDns } from "./dns";
import { rpcDomainsDue, rpcSlugForDomain, writeDomainCheck } from "./queries";

// every request on a custom domain passes the proxy, so lookups are kept briefly per server instance
const FOUND_TTL_MS = 60_000;
const MISSING_TTL_MS = 30_000;
const MAX_ENTRIES = 1000;
const cache = new Map<string, { slug: string | null; expires: number }>();

function siteHost(): string | null {
  try {
    return new URL(publicEnv.siteUrl).hostname.toLowerCase();
  } catch {
    return null;
  }
}

function remember(host: string, slug: string | null): void {
  if (cache.size >= MAX_ENTRIES) {
    const oldest = cache.keys().next();
    if (!oldest.done) cache.delete(oldest.value);
  }
  cache.set(host, { slug, expires: Date.now() + (slug ? FOUND_TTL_MS : MISSING_TTL_MS) });
}

/**
 * the business slug served on a verified custom domain, or null for any other host.
 * only domains whose dns check passed, on an active or suspended business whose plan includes custom domains, resolve.
 */
export async function slugForCustomDomain(host: string): Promise<string | null> {
  if (host === siteHost()) return null;
  const hit = cache.get(host);
  if (hit && hit.expires > Date.now()) return hit.slug;

  const admin = getAdminClient();
  if (!admin) return null;
  const { data, error } = await rpcSlugForDomain(admin, host);
  if (error) {
    // a failed lookup is not cached, so the next request tries again
    logError("tenant-hosts.lookup", error);
    return null;
  }
  const parsed = z.string().nullable().safeParse(data);
  const slug = parsed.success && isWorkspaceSlug(parsed.data) ? parsed.data : null;
  remember(host, slug);
  return slug;
}

const dueRow = z.object({
  tenant_id: z.string(),
  custom_domain: z.string(),
  custom_domain_token: z.string().nullable(),
  custom_domain_verified_at: z.string().nullable(),
});

const RECHECK_BATCH = 20;

/**
 * checks verified custom domains once a day. a domain whose records are gone for three days stops routing
 * and the business sees it as pending again. returns how many were checked and dropped.
 */
export async function recheckCustomDomains(now = new Date()): Promise<{ checked: number; dropped: number }> {
  const admin = getAdminClient();
  if (!admin) return { checked: 0, dropped: 0 };
  const { data, error } = await rpcDomainsDue(admin, RECHECK_BATCH);
  if (error) throw error;
  const rows = z.array(dueRow).parse(data ?? []);

  let dropped = 0;
  for (const row of rows) {
    const { ownershipVerified, routingVerified } = await checkDomainDns(row.custom_domain, domainVerificationToken(row.tenant_id, row.custom_domain_token));
    const passed = ownershipVerified && routingVerified;
    const drop = !passed && shouldDropDomain(row.custom_domain_verified_at, now);
    const { error: writeError } = await writeDomainCheck(admin, row.tenant_id, row.custom_domain, { passed, drop, at: now.toISOString() });
    if (writeError) {
      logError("tenant-hosts.recheck", writeError);
      continue;
    }
    if (drop) {
      dropped += 1;
      cache.delete(row.custom_domain);
    }
  }
  return { checked: rows.length, dropped };
}
