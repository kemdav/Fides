import "server-only";
import type { User } from "@supabase/supabase-js";
import type { createClient } from "@/lib/supabase/server";
import type { EditableProfile, PasswordChange } from "./schema";

export type AccountClient = Awaited<ReturnType<typeof createClient>>;
type Workspace = { id: string; name: string; slug: string };
type Profile = { full_name: string | null; email: string | null };
const PHOTO_BUCKET = "merchant-account-photos";

export async function getAccountUser(client: AccountClient): Promise<User | null> {
  const { data } = await client.auth.getUser();
  return data.user;
}

export async function findWorkspace(client: AccountClient, slug: string): Promise<Workspace | null> {
  const { data, error } = await client.from("tenants").select("id, name, slug").eq("slug", slug).maybeSingle();
  if (error) throw new Error("could not load the account workspace");
  return data;
}

export async function findProfile(client: AccountClient, id: string): Promise<Profile | null> {
  const { data, error } = await client.from("profiles").select("full_name, email").eq("id", id).maybeSingle();
  if (error) throw new Error("could not load the account profile");
  return data;
}

export async function saveProfile(client: AccountClient, profile: EditableProfile): Promise<boolean> {
  const { error } = await client.auth.updateUser({ data: { merchant_account_profile: profile } });
  return !error;
}

export async function getPhoto(client: AccountClient, id: string): Promise<string | null> {
  const { data } = await client.storage.from(PHOTO_BUCKET).createSignedUrl(`${id}/photo`, 3600);
  return data?.signedUrl ?? null;
}

export async function uploadPhoto(client: AccountClient, id: string, file: File): Promise<boolean> {
  const { error } = await client.storage.from(PHOTO_BUCKET).upload(`${id}/photo`, file, {
    upsert: true,
    contentType: file.type,
    cacheControl: "0",
  });
  return !error;
}

export async function updatePassword(client: AccountClient, input: PasswordChange): Promise<string | null> {
  const { error } = await client.auth.updateUser({
    current_password: input.currentPassword,
    password: input.newPassword,
  });
  return error ? error.code ?? "unknown" : null;
}

export async function signOutOtherSessions(client: AccountClient): Promise<boolean> {
  const { error } = await client.auth.signOut({ scope: "others" });
  return !error;
}

export async function getAuthenticatorStatus(client: AccountClient): Promise<boolean | null> {
  const { data, error } = await client.auth.mfa.listFactors();
  return error ? null : data.totp.some((factor) => factor.status === "verified");
}
