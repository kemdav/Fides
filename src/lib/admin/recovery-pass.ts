import "server-only";
import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";
import { secretHash } from "@/lib/auth/secret-hash";

/**
 * A recovery code cannot raise a session to the authenticator level, so using one hands out a signed pass instead.
 * The pass is tied to this one sign-in (its session id) and ends after a few hours, so a new sign-in needs a code again.
 */
const COOKIE = "fides_admin_recovery";
const HOURS = 12;

function sessionIdOf(accessToken: string): string | null {
  try {
    const payload: unknown = JSON.parse(Buffer.from(accessToken.split(".")[1] ?? "", "base64url").toString("utf8"));
    return typeof payload === "object" && payload !== null && "session_id" in payload && typeof payload.session_id === "string" ? payload.session_id : null;
  } catch {
    return null;
  }
}

const sign = (userId: string, sessionId: string, expires: number) => secretHash("admin-recovery-pass", `${userId}:${sessionId}:${expires}`);

async function currentSessionId(supabase: SupabaseClient): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session ? sessionIdOf(data.session.access_token) : null;
}

export async function grantRecoveryPass(supabase: SupabaseClient, userId: string): Promise<void> {
  const sessionId = await currentSessionId(supabase);
  if (!sessionId) throw new Error("no session to attach the recovery pass to");
  const expires = Date.now() + HOURS * 3_600_000;
  (await cookies()).set(COOKIE, `${expires}.${sign(userId, sessionId, expires)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: HOURS * 3600,
  });
}

export async function hasRecoveryPass(supabase: SupabaseClient, userId: string): Promise<boolean> {
  const value = (await cookies()).get(COOKIE)?.value;
  if (!value) return false;
  const [expiresText = "", signature = ""] = value.split(".");
  const expires = Number(expiresText);
  if (!Number.isFinite(expires) || expires < Date.now()) return false;
  const sessionId = await currentSessionId(supabase);
  if (!sessionId) return false;
  const expected = Buffer.from(sign(userId, sessionId, expires));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export async function clearRecoveryPass(): Promise<void> {
  (await cookies()).delete(COOKIE);
}
