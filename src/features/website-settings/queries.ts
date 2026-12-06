import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";

type Client = SupabaseClient<Database>;

export async function getActiveWebsiteSlug(client: Client, tenantId: string): Promise<string | null> {
  const { data } = await client.from("tenants").select("slug")
    .eq("id", tenantId).eq("status", "active").maybeSingle();
  return data?.slug ?? null;
}

export async function writeWebsiteVisibility(
  client: Client,
  tenantId: string,
  isPublished: boolean,
): Promise<boolean> {
  const { error } = await client.from("tenant_settings").upsert(
    { tenant_id: tenantId, is_published: isPublished },
    { onConflict: "tenant_id" },
  );
  return !error;
}

export async function uploadWebsiteAsset(
  client: Client,
  path: string,
  file: File,
): Promise<string | null> {
  const bucket = client.storage.from("tenant-assets");
  const { error } = await bucket.upload(path, file, { contentType: file.type });
  return error ? null : bucket.getPublicUrl(path).data.publicUrl;
}
