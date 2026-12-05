import "server-only";
import { createHmac } from "node:crypto";
import { getServerEnv } from "@/lib/env";

/** a keyed hash for values that must be checked but never stored, such as recovery codes */
export function secretHash(purpose: string, value: string): string {
  const env = getServerEnv();
  const key = env.PASSWORD_RESET_SECRET ?? env.SUPABASE_SECRET_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("no server secret is configured");
  return createHmac("sha256", key).update(`${purpose}:${value}`).digest("hex");
}
