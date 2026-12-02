import "server-only";
import { createClient as createDetachedClient } from "@supabase/supabase-js";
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

export type TotpSetup = { factorId: string; qrCode: string; secret: string };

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
export async function startEnrollment(): Promise<TotpSetup> {
  const supabase = await createClient();
  for (const factor of await totpFactors()) {
    if (factor.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: factor.id });
  }
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `Fides admin ${crypto.randomUUID().slice(0, 8)}` });
  if (error || !data) throw new Error(`could not start the setup: ${error?.status ?? "failed"}`);
  // a png the page can show as an ordinary image
  return { factorId: data.id, qrCode: await toDataURL(data.totp.uri, { margin: 1, width: 320 }), secret: data.totp.secret };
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
