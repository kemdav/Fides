import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import type { CategoryMutation, SaveServiceInput } from "./schema";

type Db = SupabaseClient<Database>;

const PHOTO_BUCKET = "service-photos";

export function mutateCategory(db: Db, input: CategoryMutation) {
  if (input.operation === "saveChanges") {
    return db.rpc("save_service_category_draft", {
      p_tenant_id: input.tenantId,
      p_category_ids: input.categoryIds,
      p_deleted_ids: input.deletedIds,
      p_renames: input.renames,
    });
  }

  if (input.operation === "delete") {
    return db.rpc("delete_service_category", { p_tenant_id: input.tenantId, p_id: input.id });
  }

  if (input.operation === "reorder") {
    return db.rpc("reorder_service_categories", {
      p_tenant_id: input.tenantId,
      p_category_ids: input.categoryIds,
    });
  }

  if (input.operation === "move") {
    return db.rpc("move_service_category", {
      p_tenant_id: input.tenantId,
      p_id: input.id,
      p_target_id: input.targetId,
      p_before: input.before,
    });
  }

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
    p_featured: input.id ? input.featured : false,
  }).single();
}

export async function findExistingServicePhoto(db: Db, tenantId: string, serviceId: string) {
  const { data } = await db
    .from("services")
    .select("image_url")
    .eq("tenant_id", tenantId)
    .eq("id", serviceId)
    .maybeSingle();
  return data;
}

export async function uploadPhoto(db: Db, path: string, photo: File): Promise<string | null> {
  const bucket = db.storage.from(PHOTO_BUCKET);
  const bytes = Buffer.from(await photo.arrayBuffer());
  const { error } = await bucket.upload(path, bytes, { contentType: photo.type, cacheControl: "3600" });
  return error ? null : bucket.getPublicUrl(path).data.publicUrl;
}

export async function removePhoto(db: Db, tenantId: string, url: string): Promise<void> {
  const path = url.split("/").slice(-2).join("/");
  const bucket = db.storage.from(PHOTO_BUCKET);
  if (path.startsWith(tenantId + "/") && bucket.getPublicUrl(path).data.publicUrl === url) {
    await bucket.remove([path]);
  }
}

export async function getCatalogRows(supabase: Db, tenantId: string) {
  // 3. Parallel Database Queries for Tenant Catalog & Staff
  const [
    servicesResult,
    packagesResult,
    addonsResult,
    staffResult,
    categoriesResult,
  ] = await Promise.all([
    supabase
      .from("services")
      .select(`
        id,
        tenant_id,
        name,
        slug,
        description,
        image_url,
        duration_minutes,
        buffer_minutes,
        price_cents,
        active,
        featured,
        is_archived,
        category_id,
        created_at,
        updated_at,
        service_categories (id, name, slug),
        staff_service_skills (
          staff_id,
          staff_members (id, full_name, title, image_url)
        )
      `)
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false }),

    supabase
      .from("packages")
      .select(`
        id,
        tenant_id,
        name,
        slug,
        description,
        price_cents,
        duration_minutes,
        active,
        is_archived,
        created_at,
        updated_at,
        package_items (
          quantity,
          services (id, name, price_cents, duration_minutes)
        )
      `)
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false }),

    supabase
      .from("service_addons")
      .select(`
        id,
        tenant_id,
        name,
        description,
        duration_minutes,
        price_cents,
        active,
        is_archived,
        created_at,
        updated_at,
        service_addon_links (service_id)
      `)
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false }),

    supabase
      .from("staff_members")
      .select("id, full_name, title, image_url")
      .eq("tenant_id", tenantId)
      .eq("active", true)
      .order("sort_order", { ascending: true }),

    supabase
      .from("service_categories")
      .select("id, name, slug, active")
      .eq("tenant_id", tenantId)
      .order("sort_order", { ascending: true })
      .order("id"),
  ]);

  return { servicesResult, packagesResult, addonsResult, staffResult, categoriesResult };
}

export async function findCatalogTenant(supabase: Db, slug: string) {
  const { data } = await supabase.from("tenants").select("id, name, status").eq("slug", slug).maybeSingle();
  return data;
}

export async function findCatalogProfile(supabase: Db, userId: string) {
  const { data } = await supabase.from("profiles").select("full_name").eq("id", userId).maybeSingle();
  return data;
}
