import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { fail, ok } from "@/lib/result";
import type { ActionResult } from "@/lib/result";
import type { Database } from "@/types/database.types";
import { findExistingServicePhoto, mutateCategory, removePhoto, saveServiceRow, uploadPhoto } from "./queries";
import { PHOTO_TYPES } from "./schema";
import type { CategoryMutation, SaveServiceInput } from "./schema";

type Db = SupabaseClient<Database>;

type SavedService = { id: string; slug: string; imageUrl: string | null };

export async function changeCategory(db: Db, input: CategoryMutation): Promise<ActionResult<void>> {
  const { error } = await mutateCategory(db, input);
  if (error?.code === "P0002") return fail("NOT_FOUND", "This category is no longer available.");
  if ((input.operation === "reorder" || input.operation === "saveChanges") && error?.code === "PT409") {
    return fail("CONFLICT", "The category list changed. Review the updated list before saving again.");
  }
  if (error) return fail("INTERNAL", "Could not save the category. Try again.");
  return ok(undefined);
}

async function imageExtension(photo: File): Promise<string | null> {
  const bytes = Buffer.from(await photo.slice(0, 12).arrayBuffer());
  if (photo.type === "image/jpeg" && bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) {
    return PHOTO_TYPES[photo.type];
  }
  if (photo.type === "image/png" && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    return PHOTO_TYPES[photo.type];
  }
  if (photo.type === "image/webp" && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") {
    return PHOTO_TYPES[photo.type];
  }
  return null;
}

export async function saveService(db: Db, input: SaveServiceInput): Promise<ActionResult<SavedService>> {
  let imageUrl: string | null = null;
  if (input.photo) {
    const extension = await imageExtension(input.photo);
    if (!extension) return fail("VALIDATION", "Choose a valid JPG, PNG, or WebP photo.");
    imageUrl = await uploadPhoto(db, `${input.tenantId}/${crypto.randomUUID()}.${extension}`, input.photo);
    if (!imageUrl) return fail("INTERNAL", "Could not upload the photo. Try again.");
  } else if (input.id) {
    const existing = await findExistingServicePhoto(db, input.tenantId, input.id);
    if (!existing) return fail("NOT_FOUND", "This service is no longer available.");
    if (!existing.image_url) return fail("VALIDATION", "Please upload a service photo.");
  } else {
    return fail("VALIDATION", "Please upload a service photo.");
  }

  const { data, error } = await saveServiceRow(db, input, imageUrl);
  if (error || !data) {
    if (imageUrl) await removePhoto(db, input.tenantId, imageUrl);
    if (error?.code === "22023") {
      return fail(
        "VALIDATION",
        error.message.includes("featured")
          ? "Up to 3 services can be featured on the storefront. Turn off another featured service first."
          : "Choose an active service category.",
      );
    }
    if (error?.code === "23503") return fail("VALIDATION", "Check your staff assignments and try again.");
    if (error?.code === "P0002") return fail("NOT_FOUND", "This service is no longer available.");
    return fail("INTERNAL", "Could not save the service. Try again.");
  }

  if (data.previous_image_url && data.previous_image_url !== data.image_url) {
    await removePhoto(db, input.tenantId, data.previous_image_url);
  }
  return ok({ id: data.id, slug: data.slug, imageUrl: data.image_url });
}

export type { SavedService };
