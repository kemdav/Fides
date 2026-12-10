import "server-only";
import type { AdminClient } from "@/lib/supabase/admin";
import type { IndexableStorefront } from "./model";

/** active, published storefronts whose owner allows search indexing */
export async function listIndexableStorefronts(admin: AdminClient): Promise<IndexableStorefront[]> {
  const { data, error } = await admin
    .from("tenant_settings")
    .select("updated_at, tenants!inner(slug, status)")
    .eq("is_published", true)
    .eq("allow_indexing", true)
    .eq("tenants.status", "active")
    .order("updated_at", { ascending: false })
    .limit(10_000);
  if (error) throw error;

  return data.flatMap((row) => {
    const tenant = Array.isArray(row.tenants) ? row.tenants[0] : row.tenants;
    return tenant?.slug ? [{ slug: tenant.slug, updatedAt: row.updated_at }] : [];
  });
}
