import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AdminClient } from "@/lib/supabase/admin";
import type { createClient } from "@/lib/supabase/server";

// the generated types predate these functions and the verified column
const untyped = (client: AdminClient): SupabaseClient => client;

/** the slug of the active business whose verified custom domain is this host, if any */
export async function rpcSlugForDomain(admin: AdminClient, host: string) {
  return untyped(admin).rpc("tenant_slug_for_domain", { p_host: host });
}

/** verified domains whose daily check is due */
export async function rpcDomainsDue(admin: AdminClient, limit: number) {
  return untyped(admin).rpc("custom_domains_due", { p_limit: limit });
}

/** records a daily check; only the dropped case changes the status */
export async function writeDomainCheck(
  admin: AdminClient,
  tenantId: string,
  domain: string,
  result: { passed: boolean; drop: boolean; at: string },
) {
  return untyped(admin)
    .from("tenant_settings")
    .update({
      custom_domain_last_checked_at: result.at,
      ...(result.passed ? { custom_domain_verified_at: result.at } : {}),
      ...(result.drop ? { custom_domain_status: "pending_dns" } : {}),
    })
    // only if the business did not change its domain meanwhile
    .eq("tenant_id", tenantId)
    .eq("custom_domain", domain);
}

type UserClient = Awaited<ReturnType<typeof createClient>>;

/** saves the owner's dns check; row security limits it to their own business */
export async function saveDomainCheck(
  supabase: UserClient,
  row: { tenantId: string; domain: string; token: string; status: "active" | "pending_dns"; at: string },
) {
  const client: SupabaseClient = supabase;
  return client.from("tenant_settings").upsert(
    {
      tenant_id: row.tenantId,
      custom_domain: row.domain,
      custom_domain_status: row.status,
      custom_domain_token: row.token,
      custom_domain_last_checked_at: row.at,
      ...(row.status === "active" ? { custom_domain_verified_at: row.at } : {}),
    },
    { onConflict: "tenant_id" },
  );
}
