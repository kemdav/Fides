import { createHash, randomBytes } from "node:crypto";
import { LINK_DAYS } from "./constants.ts";

/** only the hash is stored: someone reading the database cannot use the link */
export function hashLinkToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function newLink(now: Date = new Date()): { token: string; tokenHash: string; expiresAt: string } {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: hashLinkToken(token), expiresAt: new Date(now.getTime() + LINK_DAYS * 86_400_000).toISOString() };
}

export type LinkState = "open" | "expired" | "invalid";

export function linkState(
  request: { used_at: string | null; expires_at: string } | null,
  applicationStatus: string | undefined,
  now: Date = new Date()
): LinkState {
  if (!request || request.used_at || applicationStatus !== "changes_requested") return "invalid";
  return Date.parse(request.expires_at) > now.getTime() ? "open" : "expired";
}
