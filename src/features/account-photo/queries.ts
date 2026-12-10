import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";

export const PHOTO_AUDIENCES = ["merchant", "customer"] as const;
export type PhotoAudience = (typeof PHOTO_AUDIENCES)[number];

const BUCKETS: Record<PhotoAudience, string> = {
  merchant: "merchant-account-photos",
  customer: "customer-account-photos",
};

export async function getUserId(client: SupabaseClient<Database>): Promise<string | null> {
  const { data } = await client.auth.getUser();
  return data.user?.id ?? null;
}

/** storage policies only let a user read the file named after their own id */
export async function downloadPhoto(client: SupabaseClient<Database>, audience: PhotoAudience, userId: string): Promise<Blob | null> {
  const { data, error } = await client.storage.from(BUCKETS[audience]).download(`${userId}/photo`);
  return error ? null : data;
}
