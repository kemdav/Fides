import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { getServerEnv } from "@/lib/env";

export type FormTokenState = "ok" | "too-fast" | "stale" | "invalid";

function secret(): string {
  const env = getServerEnv();
  return env.PASSWORD_RESET_SECRET ?? env.SUPABASE_SECRET_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY ?? "fides-form-token";
}

const sign = (issuedAt: string) => createHmac("sha256", secret()).update(`form:${issuedAt}`).digest("hex").slice(0, 32);

/** a signed time stamp for a public form. a bot that posts straight to the action has none, or sends it too soon */
export function issueFormToken(now: number = Date.now()): string {
  const issuedAt = now.toString(36);
  return `${issuedAt}.${sign(issuedAt)}`;
}

export function checkFormToken(token: string, { minMs, maxMs }: { minMs: number; maxMs: number }, now: number = Date.now()): FormTokenState {
  const [issuedAt = "", signature = ""] = token.split(".");
  const expected = Buffer.from(sign(issuedAt));
  const given = Buffer.from(signature);
  if (!issuedAt || expected.length !== given.length || !timingSafeEqual(expected, given)) return "invalid";
  const age = now - Number.parseInt(issuedAt, 36);
  if (age < minMs) return "too-fast";
  return age > maxMs ? "stale" : "ok";
}
