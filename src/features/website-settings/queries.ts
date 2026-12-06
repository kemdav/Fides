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
): Promise<"updated" | "missing-cover" | "failed"> {
  if (isPublished) {
    const { data, error } = await client.from("tenant_settings")
      .update({ is_published: true })
      .eq("tenant_id", tenantId)
      .not("cover_photo_url", "is", null)
      .neq("cover_photo_url", "")
      .select("tenant_id")
      .maybeSingle();
    if (error) return "failed";
    return data ? "updated" : "missing-cover";
  }

  const { error } = await client.from("tenant_settings").upsert(
    { tenant_id: tenantId, is_published: isPublished },
    { onConflict: "tenant_id" },
  );
  return error ? "failed" : "updated";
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
