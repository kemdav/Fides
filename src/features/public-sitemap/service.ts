import "server-only";
import { getAdminClient } from "@/lib/supabase/admin";
import { logError } from "@/lib/log";
import type { IndexableStorefront } from "./model";
import { listIndexableStorefronts } from "./queries";

/** never throws: the sitemap must still serve platform pages when the database is down */
export async function indexableStorefronts(): Promise<IndexableStorefront[]> {
  const admin = getAdminClient();
  if (!admin) return [];
  try {
    return await listIndexableStorefronts(admin);
  } catch (error) {
    logError("sitemap.storefronts_failed", error);
    return [];
  }
}
