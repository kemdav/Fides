import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env";
import type { Database } from "@/types/database.types";

export type WorkspaceLoginClient = SupabaseClient<Database>;

export function createWorkspaceLoginClient(userAgent?: string): WorkspaceLoginClient {
  return createClient<Database>(publicEnv.supabaseUrl, publicEnv.supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    ...(userAgent ? { global: { headers: { "User-Agent": userAgent } } } : {}),
  });
}

export async function findWorkspaceForLogin(
  db: WorkspaceLoginClient,
  slug: string,
): Promise<{ id: string; status: string } | null> {
  const { data } = await db
    .from("tenants")
    .select("id, status")
    .eq("slug", slug)
    .in("status", ["active", "suspended"])
    .maybeSingle();
  return data ? { id: data.id, status: data.status } : null;
}

export async function readStaffLoginStatus(
  db: WorkspaceLoginClient,
  tenantId: string,
  userId: string,
): Promise<boolean | null> {
  const { data, error } = await db.from("staff_members").select("active")
    .eq("tenant_id", tenantId).eq("profile_id", userId).maybeSingle();
  if (error) throw new Error("Could not verify staff access.");
  return data?.active ?? null;
}

export async function hasCustomerAccess(db: WorkspaceLoginClient, tenantId: string, userId: string): Promise<boolean> {
  const { data, error } = await db.from("customers").select("id")
    .eq("tenant_id", tenantId).eq("profile_id", userId).is("archived_at", null).limit(1);
  if (error) throw new Error("Could not verify customer access.");
  return Boolean(data?.length);
}
