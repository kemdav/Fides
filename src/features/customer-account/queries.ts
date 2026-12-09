import "server-only";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { getTenantBySlug } from "@/lib/supabase/queries";
import type { Database, Tables } from "@/types/database.types";
import type { CustomerProfileInput } from "./schema";

export type AccountClient = SupabaseClient<Database>;
export type CustomerRecord = Pick<Tables<"customers">, "id" | "full_name" | "phone" | "birthday" | "address">;
const PHOTO_BUCKET = "customer-account-photos";

export async function getAccountUser(client: AccountClient): Promise<User | null> {
  const { data } = await client.auth.getUser();
  return data.user;
}

export async function findWorkspace(slug: string): Promise<{ id: string; name: string; slug: string; active: boolean } | null> {
  const tenant = await getTenantBySlug(slug);
  return tenant ? { id: tenant.id, name: tenant.name, slug: tenant.slug, active: tenant.status === "active" } : null;
}

export async function findCustomer(client: AccountClient, tenantId: string, userId: string): Promise<CustomerRecord | null> {
  const { data, error } = await client.from("customers").select("id, full_name, phone, birthday, address")
    .eq("tenant_id", tenantId).eq("profile_id", userId).maybeSingle();
  if (error) throw new Error("could not load the customer profile");
  return data;
}

export async function saveCustomer(client: AccountClient, customerId: string, userId: string, input: CustomerProfileInput): Promise<boolean> {
  const { data, error } = await client.from("customers").update({
    full_name: input.name,
    phone: input.phone || null,
    birthday: input.birthday || null,
    address: input.address || null,
  }).eq("id", customerId).eq("profile_id", userId).select("id");
  return !error && data.length === 1;
}

export async function getPhoto(client: AccountClient, userId: string): Promise<string | null> {
  const { data } = await client.storage.from(PHOTO_BUCKET).createSignedUrl(`${userId}/photo`, 3600);
  return data?.signedUrl ?? null;
}

export async function uploadPhoto(client: AccountClient, userId: string, file: File): Promise<boolean> {
  const { error } = await client.storage.from(PHOTO_BUCKET).upload(`${userId}/photo`, file, {
    upsert: true,
    contentType: file.type,
    cacheControl: "0",
  });
  return !error;
}

export async function getAuthenticatorStatus(client: AccountClient): Promise<boolean | null> {
  const { data, error } = await client.auth.mfa.listFactors();
  if (error) return null;
  return data.all.some((factor) => factor.factor_type === "totp" && factor.status === "verified");
}

export type SessionRow = { id: string; created_at: string; updated_at: string; user_agent: string | null; is_current: boolean };

export async function listSessions(client: AccountClient): Promise<SessionRow[] | null> {
  const { data, error } = await client.rpc("list_own_sessions");
  return error ? null : data;
}

export async function revokeSession(client: AccountClient, sessionId: string): Promise<boolean> {
  const { data, error } = await client.rpc("revoke_own_session", { p_session_id: sessionId });
  return !error && data;
}

export async function signOutOtherSessions(client: AccountClient): Promise<boolean> {
  const { error } = await client.auth.signOut({ scope: "others" });
  return !error;
}
