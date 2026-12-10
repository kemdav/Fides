import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fail, ok } from "@/lib/result";
import type { ActionResult } from "@/lib/result";
import type { Database } from "@/types/database.types";
import * as queries from "./queries";
import type { PhotoAudience } from "./queries";

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function readOwnPhoto(client: SupabaseClient<Database>, audience: PhotoAudience): Promise<ActionResult<Blob>> {
  const userId = await queries.getUserId(client);
  if (!userId) return fail("UNAUTHENTICATED", "Sign in to see your photo.");
  const photo = await queries.downloadPhoto(client, audience, userId);
  // only the image types the upload accepts are ever served back
  if (!photo || !IMAGE_TYPES.has(photo.type)) return fail("NOT_FOUND", "No photo.");
  return ok(photo);
}
