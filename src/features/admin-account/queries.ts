import "server-only";
import { createClient as createDetachedClient, type SupabaseClient } from "@supabase/supabase-js";
import { toDataURL } from "qrcode";
import { publicEnv } from "@/lib/env";
import type { AdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function saveDisplayName(admin: AdminClient, userId: string, displayName: string): Promise<void> {
  const { error } = await admin.from("platform_admins").update({ display_name: displayName }).eq("user_id", userId).eq("active", true);
  if (error) throw new Error(`could not save the name: ${error.message}`);
}

/** checks the password on a throwaway client, so the real session keeps its second-step level */
export async function passwordIsRight(email: string, password: string): Promise<boolean> {
  const detached = createDetachedClient(publicEnv.supabaseUrl, publicEnv.supabaseKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await detached.auth.signInWithPassword({ email, password });
  return !error;
}

export async function savePassword(password: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw new Error(`could not save the password: ${error.status ?? "failed"}`);
}

/** signs the account out everywhere except here, so a stolen session stops working */
export async function endOtherSessions(): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut({ scope: "others" });
  if (error) throw new Error(`could not end other sessions: ${error.status ?? "failed"}`);
}

export type TotpSetup = { factorId: string; qrCode: string; secret: string; /** opens the authenticator app on a phone */ uri: string };

async function totpFactors() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error) throw new Error(`could not list factors: ${error.status ?? "failed"}`);
  return (data?.all ?? []).filter((factor) => factor.factor_type === "totp");
}

export async function hasVerifiedFactor(): Promise<boolean> {
  return (await totpFactors()).some((factor) => factor.status === "verified");
}

/** a new authenticator setup. an abandoned earlier one is cleared first */
export async function startEnrollment(email: string): Promise<TotpSetup> {
  const supabase = await createClient();
  for (const factor of await totpFactors()) {
    if (factor.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: factor.id });
  }
  // the issuer and the name are what the authenticator app lists the entry under: Fides, with the admin's email
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", issuer: "Fides", friendlyName: email });
  if (error || !data) throw new Error(`could not start the setup: ${error?.status ?? "failed"}`);
  // a png the page can show as an ordinary image
  return { factorId: data.id, qrCode: await toDataURL(data.totp.uri, { margin: 1, width: 320 }), secret: data.totp.secret, uri: data.totp.uri };
}

/** true when the six digits were right. this also raises the session to the second level */
export async function checkCode(factorId: string, code: string): Promise<boolean> {
  const supabase = await createClient();
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  return !error;
}

export async function verifiedFactorId(): Promise<string | null> {
  return (await totpFactors()).find((factor) => factor.status === "verified")?.id ?? null;
}

export async function removeFactor(factorId: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.auth.mfa.unenroll({ factorId });
  if (error) throw new Error(`could not turn off the second step: ${error.status ?? "failed"}`);
}

// the generated types lack the recovery table, so it is reached through a loose client
const loose = (admin: AdminClient): SupabaseClient => admin;

export async function replaceRecoveryCodes(admin: AdminClient, userId: string, hashes: string[]): Promise<void> {
  const cleared = await loose(admin).from("admin_recovery_codes").delete().eq("user_id", userId);
  if (cleared.error) throw new Error(`could not clear recovery codes: ${cleared.error.message}`);
  const { error } = await loose(admin).from("admin_recovery_codes").insert(hashes.map((code_hash) => ({ user_id: userId, code_hash })));
  if (error) throw new Error(`could not save recovery codes: ${error.message}`);
}

export async function countRecoveryCodes(admin: AdminClient, userId: string): Promise<number> {
  const { count, error } = await loose(admin).from("admin_recovery_codes").select("id", { count: "exact", head: true }).eq("user_id", userId).is("used_at", null);
  if (error) throw new Error(`could not count recovery codes: ${error.message}`);
  return count ?? 0;
}

/** true when the code was unused. it cannot be used twice */
export async function spendRecoveryCode(admin: AdminClient, userId: string, hash: string): Promise<boolean> {
  const { data, error } = await loose(admin)
    .from("admin_recovery_codes")
    .update({ used_at: new Date().toISOString() })
    .eq("user_id", userId)
    .eq("code_hash", hash)
    .is("used_at", null)
    .select("id");
  if (error) throw new Error(`could not use the recovery code: ${error.message}`);
  return (data?.length ?? 0) > 0;
}

export async function deleteRecoveryCodes(admin: AdminClient, userId: string): Promise<void> {
  const { error } = await loose(admin).from("admin_recovery_codes").delete().eq("user_id", userId);
  if (error) throw new Error(`could not clear recovery codes: ${error.message}`);
}

/** removes the authenticator for an account without needing its code */
export async function deleteAllFactors(admin: AdminClient, userId: string): Promise<void> {
  const { data, error } = await admin.auth.admin.mfa.listFactors({ userId });
  if (error) throw new Error(`could not list factors: ${error.status ?? "failed"}`);
  for (const factor of data?.factors ?? []) {
    const removed = await admin.auth.admin.mfa.deleteFactor({ userId, id: factor.id });
    if (removed.error) throw new Error(`could not remove a factor: ${removed.error.status ?? "failed"}`);
  }
}
