import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import type { CategoryMutation, SaveServiceInput } from "./schema";

type Db = SupabaseClient<Database>;

const PHOTO_BUCKET = "service-photos";

export function mutateCategory(db: Db, input: CategoryMutation) {
  return db.rpc("manage_service_category", {
    p_tenant_id: input.tenantId,
    p_operation: input.operation,
    p_id: "id" in input ? input.id : undefined,
    p_name: "name" in input ? input.name : undefined,
  });
}

export function saveServiceRow(db: Db, input: SaveServiceInput, imageUrl: string | null) {
  return db.rpc("save_catalog_service", {
    p_tenant_id: input.tenantId,
    p_id: input.id ?? null,
    p_name: input.name,
    p_description: input.description || null,
    p_duration_minutes: input.durationMinutes,
    p_buffer_minutes: input.bufferMinutes,
    p_price_cents: input.priceCents,
    p_category_id: input.categoryId,
    p_active: input.active,
    p_staff_ids: input.staffIds,
    p_replace_image: input.photo !== undefined,
    p_image_url: imageUrl,
  }).single();
}

export async function uploadPhoto(db: Db, path: string, photo: File): Promise<string | null> {
  const bucket = db.storage.from(PHOTO_BUCKET);
  const { error } = await bucket.upload(path, photo, { contentType: photo.type, cacheControl: "3600" });
  return error ? null : bucket.getPublicUrl(path).data.publicUrl;
}

export async function removePhoto(db: Db, tenantId: string, url: string): Promise<void> {
  const path = url.split("/").slice(-2).join("/");
  const bucket = db.storage.from(PHOTO_BUCKET);
  if (path.startsWith(tenantId + "/") && bucket.getPublicUrl(path).data.publicUrl === url) {
    await bucket.remove([path]);
  }
}
