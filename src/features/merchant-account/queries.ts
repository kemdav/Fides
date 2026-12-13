import "server-only";
import { createClient as createDetachedClient } from "@supabase/supabase-js";
import type { User } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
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

/** the name is also written where the other workspace pages read it, so the sidebar and this page never disagree */
export async function saveProfile(client: AccountClient, userId: string, profile: EditableProfile): Promise<boolean> {
  const { error } = await client.auth.updateUser({ data: { merchant_account_profile: profile, full_name: profile.name } });
  if (error) return false;
  const named = await client.from("profiles").update({ full_name: profile.name }).eq("id", userId);
  return !named.error;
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

/**
 * sets the password on the server, for an account whose own session is refused because an
 * authenticator is enrolled (Supabase wants the second step, which this password form does not collect).
 * The caller must have checked the current password. This ends every session, this one included
 */
export async function setPassword(userId: string, password: string): Promise<string | null> {
  const { error } = await createAdminClient().auth.admin.updateUserById(userId, { password });
  return error ? error.code ?? "unknown" : null;
}

export async function signInAgain(client: AccountClient, email: string, password: string): Promise<boolean> {
  const { error } = await client.auth.signInWithPassword({ email, password });
  return !error;
}

type TotpFactor = { id: string; verified: boolean };
export type TotpEnrollment = { factorId: string; uri: string; secret: string };

export async function listTotpFactors(client: AccountClient): Promise<TotpFactor[] | null> {
  const { data, error } = await client.auth.mfa.listFactors();
  if (error) return null;
  return data.all.filter((factor) => factor.factor_type === "totp").map(({ id, status }) => ({ id, verified: status === "verified" }));
}

export async function getAuthenticatorStatus(client: AccountClient): Promise<boolean | null> {
  const factors = await listTotpFactors(client);
  return factors && factors.some(({ verified }) => verified);
}

export async function removeUnverifiedFactor(client: AccountClient, factorId: string): Promise<void> {
  await client.auth.mfa.unenroll({ factorId });
}

export async function enrollTotp(client: AccountClient, friendlyName: string): Promise<TotpEnrollment | null> {
  const { data, error } = await client.auth.mfa.enroll({ factorType: "totp", issuer: "Fides", friendlyName });
  return error ? null : { factorId: data.id, uri: data.totp.uri, secret: data.totp.secret };
}

export async function verifyTotp(client: AccountClient, factorId: string, code: string): Promise<boolean> {
  const { error } = await client.auth.mfa.challengeAndVerify({ factorId, code });
  return !error;
}

/** checks the password on a throwaway client so the real session is left alone */
export async function passwordIsRight(email: string, password: string): Promise<boolean> {
  const detached = createDetachedClient(publicEnv.supabaseUrl, publicEnv.supabaseKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await detached.auth.signInWithPassword({ email, password });
  if (error) return false;
  // a password check creates a session even for a client that never persists its tokens
  await detached.auth.signOut({ scope: "local" });
  return true;
}

/** removed on the server: a session without the second step cannot remove its own verified factor */
export async function deleteAllTotpFactors(userId: string): Promise<boolean> {
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.mfa.listFactors({ userId });
  if (error) return false;
  for (const factor of data.factors) {
    if (factor.factor_type !== "totp") continue;
    const removed = await admin.auth.admin.mfa.deleteFactor({ userId, id: factor.id });
    if (removed.error) return false;
  }
  return true;
}

export async function replaceRecoveryCodeHashes(userId: string, hashes: string[]): Promise<void> {
  const admin = createAdminClient();
  const cleared = await admin.from("merchant_recovery_codes").delete().eq("user_id", userId);
  if (cleared.error) throw new Error(`could not clear recovery codes: ${cleared.error.message}`);
  const saved = await admin.from("merchant_recovery_codes").insert(hashes.map((code_hash) => ({ user_id: userId, code_hash })));
  if (saved.error) throw new Error(`could not save recovery codes: ${saved.error.message}`);
}

export async function countRecoveryCodeHashes(userId: string): Promise<number> {
  const { count, error } = await createAdminClient()
    .from("merchant_recovery_codes")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .is("used_at", null);
  if (error) throw new Error(`could not count recovery codes: ${error.message}`);
  return count ?? 0;
}

/** true when the code was unused. a code works once */
export async function spendRecoveryCodeHash(userId: string, hash: string): Promise<boolean> {
  const { data, error } = await createAdminClient()
    .from("merchant_recovery_codes")
    .update({ used_at: new Date().toISOString() })
    .eq("user_id", userId)
    .eq("code_hash", hash)
    .is("used_at", null)
    .select("id");
  if (error) throw new Error(`could not use the recovery code: ${error.message}`);
  return (data?.length ?? 0) > 0;
}

export async function deleteRecoveryCodeHashes(userId: string): Promise<void> {
  const { error } = await createAdminClient().from("merchant_recovery_codes").delete().eq("user_id", userId);
  if (error) throw new Error(`could not clear recovery codes: ${error.message}`);
}
