import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import { computeQrPassExpiry, type QrPassDto } from "./model";

type TypedClient = SupabaseClient<Database>;

export type QrPassRecord = QrPassDto & {
  id: string;
  appointmentId: string;
};

function toRecord(row: {
  id: string;
  appointment_id: string;
  token: string;
  issued_at: string;
  expires_at: string;
  used_at: string | null;
}): QrPassRecord {
  return {
    id: row.id,
    appointmentId: row.appointment_id,
    token: row.token,
    issuedAt: row.issued_at,
    expiresAt: row.expires_at,
    usedAt: row.used_at,
  };
}

export async function deleteUnusedQrPasses(
  client: TypedClient,
  tenantId: string,
  appointmentId: string
): Promise<void> {
  const { error } = await client
    .from("qr_passes")
    .delete()
    .eq("tenant_id", tenantId)
    .eq("appointment_id", appointmentId)
    .is("used_at", null);
  if (error) throw new Error(`qr-passes.revoke: ${error.code ?? "failed"}`);
}

export async function insertQrPass(
  client: TypedClient,
  input: { tenantId: string; appointmentId: string; endsAt: string }
): Promise<QrPassRecord> {
  const issuedAt = new Date().toISOString();
  const expiresAt = computeQrPassExpiry(input.endsAt, issuedAt);
  const { data, error } = await client
    .from("qr_passes")
    .insert({
      tenant_id: input.tenantId,
      appointment_id: input.appointmentId,
      issued_at: issuedAt,
      expires_at: expiresAt,
    })
    .select("id, appointment_id, token, issued_at, expires_at, used_at")
    .single();
  if (error || !data) throw new Error(`qr-passes.issue: ${error?.code ?? "failed"}`);
  return toRecord(data);
}

export async function findQrPassByToken(
  client: TypedClient,
  tenantId: string,
  token: string
): Promise<QrPassRecord | null> {
  const { data, error } = await client
    .from("qr_passes")
    .select("id, appointment_id, token, issued_at, expires_at, used_at")
    .eq("tenant_id", tenantId)
    .eq("token", token)
    .maybeSingle();
  if (error) throw new Error(`qr-passes.lookup: ${error.code ?? "failed"}`);
  return data ? toRecord(data) : null;
}

export async function redeemQrPassById(
  client: TypedClient,
  tenantId: string,
  passId: string
): Promise<boolean> {
  const now = new Date().toISOString();
  const { data, error } = await client
    .from("qr_passes")
    .update({ used_at: now })
    .eq("tenant_id", tenantId)
    .eq("id", passId)
    .is("used_at", null)
    .gt("expires_at", now)
    .select("id")
    .maybeSingle();
  if (error) throw new Error(`qr-passes.redeem: ${error.code ?? "failed"}`);
  return Boolean(data);
}

export async function markUnusedQrPassesUsed(
  client: TypedClient,
  tenantId: string,
  appointmentId: string
): Promise<void> {
  const { error } = await client
    .from("qr_passes")
    .update({ used_at: new Date().toISOString() })
    .eq("tenant_id", tenantId)
    .eq("appointment_id", appointmentId)
    .is("used_at", null);
  if (error) throw new Error(`qr-passes.mark-used: ${error.code ?? "failed"}`);
}
