// shared by booking confirmation, check-in, and tests. no server imports here.

export type QrPassStatus = "active" | "used" | "expired";

export type QrPassDto = {
  token: string;
  issuedAt: string;
  expiresAt: string;
  usedAt: string | null;
};

export const QR_PASS_GRACE_HOURS = 24;
const HOUR_MS = 60 * 60 * 1000;

/** computes a safe expiry at least 24h after both issuance and appointment end */
export function computeQrPassExpiry(endsAtIso: string, issuedAtIso?: string): string {
  const issuedMs = issuedAtIso && !Number.isNaN(Date.parse(issuedAtIso)) ? Date.parse(issuedAtIso) : Date.now();
  const minExpiryMs = issuedMs + QR_PASS_GRACE_HOURS * HOUR_MS;
  const endMs = Date.parse(endsAtIso);
  if (Number.isNaN(endMs)) return new Date(minExpiryMs).toISOString();
  return new Date(Math.max(endMs + QR_PASS_GRACE_HOURS * HOUR_MS, minExpiryMs)).toISOString();
}

export function evaluateQrPassState(
  pass: Pick<QrPassDto, "expiresAt" | "usedAt">,
  now: Date = new Date()
): QrPassStatus {
  if (pass.usedAt !== null) return "used";
  const expiresMs = Date.parse(pass.expiresAt);
  if (Number.isNaN(expiresMs) || expiresMs <= now.getTime()) return "expired";
  return "active";
}

export function formatQrPassExpiry(expiresAtIso: string, timeZone = "Asia/Manila"): string {
  const date = new Date(expiresAtIso);
  if (Number.isNaN(date.getTime())) return "";
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone,
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(date);
  } catch {
    return date.toISOString();
  }
}
