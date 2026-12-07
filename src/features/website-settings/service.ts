import "server-only";
import { randomUUID } from "node:crypto";
import { publicEnv } from "@/lib/env";
import { aboutPhotoFields, aboutPhotoAssetTypeSchema, COVER_PHOTO_REQUIRED } from "@/lib/validations/website-settings";
import type { AboutPageContent, WebsiteAssetType } from "@/lib/validations/website-settings";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { TenantAccess } from "@/lib/merchant/access";
import { fail, ok } from "@/lib/result";
import type { ActionResult } from "@/lib/result";
import type { Database } from "@/types/database.types";
import { getActiveWebsiteSlug, uploadWebsiteAsset, writeWebsiteVisibility } from "./queries";

export async function setWebsiteVisibility(
  client: SupabaseClient<Database>,
  access: TenantAccess | null,
  isPublished: boolean,
): Promise<ActionResult<{ slug: string }>> {
  if (access?.role !== "owner") {
    return fail("FORBIDDEN", "Only the business owner can change website visibility.");
  }

  const slug = await getActiveWebsiteSlug(client, access.tenantId);
  if (!slug) return fail("INVALID_STATE", "Website visibility requires an active business.");

  const result = await writeWebsiteVisibility(client, access.tenantId, isPublished);
  if (result === "missing-cover") return fail("VALIDATION", COVER_PHOTO_REQUIRED);
  if (result === "failed") return fail("INTERNAL", "Website visibility could not be updated. Try again.");

  return ok({ slug });
}

const rasterExtensions = new Map([
  ["image/png", "png"],
  ["image/jpeg", "jpg"],
  ["image/webp", "webp"],
]);

export async function saveWebsiteAsset(
  client: SupabaseClient<Database>,
  tenantId: string,
  assetType: WebsiteAssetType,
  file: File,
): Promise<ActionResult<{ url: string; filename: string }>> {
  const isRasterPhoto = assetType === "homepage-about" || assetType === "contact-hero" || aboutPhotoAssetTypeSchema.safeParse(assetType).success;
  const suffix = isRasterPhoto
    ? rasterExtensions.get(file.type) ?? "png"
    : file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
  const storagePath = `${tenantId}/${assetType}/${randomUUID()}.${suffix}`;
  const url = await uploadWebsiteAsset(client, storagePath, file);
  if (!url) return fail("INTERNAL", "Could not upload the image. Try again.");
  return ok({ url, filename: file.name });
}

export function isTenantWebsitePhoto(
  url: string | null | undefined,
  tenantId: string,
  assetType: WebsiteAssetType,
): boolean {
  if (!url) return true;
  const parsed = new URL(url);
  const storageRoot = new URL(publicEnv.supabaseUrl);
  const prefix = `/storage/v1/object/public/tenant-assets/${tenantId}/${assetType}/`;
  return parsed.origin === storageRoot.origin &&
    parsed.pathname.startsWith(prefix) &&
    /^[\w-]+\.(?:jpg|png|webp)$/.test(parsed.pathname.slice(prefix.length));
}

export function hasTenantAboutPhotos(content: AboutPageContent, tenantId: string): boolean {
  return aboutPhotoAssetTypeSchema.options.every((assetType) =>
    isTenantWebsitePhoto(content[aboutPhotoFields[assetType].url], tenantId, assetType),
  );
}
