import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { logError } from "@/lib/log";
import { getAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/types/database.types";
import { evaluateQrPassState, type QrPassDto } from "./model";
import {
  deleteUnusedQrPasses,
  findQrPassByToken,
  insertQrPass,
  markUnusedQrPassesUsed,
  redeemQrPassById,
} from "./queries";

type TypedClient = SupabaseClient<Database>;

export type CheckInTargetResolution =
  | { ok: true; appointmentId: string; passId: string | null }
  | { ok: false; reason: "used" | "expired"; message: string };

/** issues a single active one-time qr pass for a confirmed appointment, replacing any older unused pass */
export async function issueOneTimeQrPass(
  tenantId: string,
  appointmentId: string,
  endsAt: string
): Promise<QrPassDto | null> {
  const admin = getAdminClient();
  if (!admin) return null;
  try {
    await deleteUnusedQrPasses(admin, tenantId, appointmentId);
    const created = await insertQrPass(admin, { tenantId, appointmentId, endsAt });
    return {
      token: created.token,
      issuedAt: created.issuedAt,
      expiresAt: created.expiresAt,
      usedAt: created.usedAt,
    };
  } catch (error) {
    logError("qr-passes.issue", error);
    return null;
  }
}

export async function revokeOneTimeQrPasses(tenantId: string, appointmentId: string): Promise<void> {
  const admin = getAdminClient();
  if (!admin) return;
  try {
    await deleteUnusedQrPasses(admin, tenantId, appointmentId);
  } catch (error) {
    logError("qr-passes.revoke", error);
  }
}

export async function markAppointmentQrPassesUsed(
  client: TypedClient,
  tenantId: string,
  appointmentId: string
): Promise<void> {
  try {
    await markUnusedQrPassesUsed(client, tenantId, appointmentId);
  } catch (error) {
    logError("qr-passes.mark-used", error);
  }
}

/**
 * Resolves a scanned/typed UUID against one-time qr_passes tokens first, enforcing
 * single-use and expiry rules, with backward-compatible fallback to appointments.id.
 */
export async function resolveCheckInTarget(
  client: TypedClient,
  tenantId: string,
  code: string
): Promise<CheckInTargetResolution> {
  const pass = await findQrPassByToken(client, tenantId, code);
  if (!pass) {
    return { ok: true, appointmentId: code, passId: null };
  }

  const state = evaluateQrPassState(pass);
  if (state === "used") {
    return {
      ok: false,
      reason: "used",
      message: "This one-time QR check-in pass has already been used.",
    };
  }
  if (state === "expired") {
    return {
      ok: false,
      reason: "expired",
      message: "This one-time QR check-in pass has expired. Verify the booking in Appointments.",
    };
  }
  return { ok: true, appointmentId: pass.appointmentId, passId: pass.id };
}

export async function redeemCheckInPass(
  client: TypedClient,
  tenantId: string,
  passId: string
): Promise<boolean> {
  return redeemQrPassById(client, tenantId, passId);
}
