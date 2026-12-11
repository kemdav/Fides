import "server-only";
import { randomInt } from "node:crypto";
import { secretHash } from "@/lib/auth/secret-hash";
import { createAdminClient } from "@/lib/supabase/admin";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const COUNT = 10;
/** two groups of five, shown with a dash and typed with or without it */
const SHAPE = /^[A-Za-z2-9]{5}-?[A-Za-z2-9]{5}$/;

const normalize = (value: string): string => value.replace(/[\s-]/g, "").toUpperCase();
const hash = (value: string): string => secretHash("merchant-recovery", normalize(value));

export const looksLikeRecoveryCode = (value: string): boolean => SHAPE.test(value.trim());

function newCode(): string {
  const group = (): string => Array.from({ length: 5 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  return `${group()}-${group()}`;
}

/** ten new codes replace any older ones. the plain codes are shown once and never stored */
export async function issueRecoveryCodes(userId: string): Promise<string[]> {
  const admin = createAdminClient();
  const codes = Array.from({ length: COUNT }, newCode);
  const cleared = await admin.from("merchant_recovery_codes").delete().eq("user_id", userId);
  if (cleared.error) throw new Error(`could not clear recovery codes: ${cleared.error.message}`);
  const saved = await admin.from("merchant_recovery_codes").insert(codes.map((code) => ({ user_id: userId, code_hash: hash(code) })));
  if (saved.error) throw new Error(`could not save recovery codes: ${saved.error.message}`);
  return codes;
}

export async function recoveryCodesLeft(userId: string): Promise<number> {
  const { count, error } = await createAdminClient()
    .from("merchant_recovery_codes")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .is("used_at", null);
  if (error) throw new Error(`could not count recovery codes: ${error.message}`);
  return count ?? 0;
}

/** true when the code was unused. a code works once */
export async function spendRecoveryCode(userId: string, code: string): Promise<boolean> {
  const { data, error } = await createAdminClient()
    .from("merchant_recovery_codes")
    .update({ used_at: new Date().toISOString() })
    .eq("user_id", userId)
    .eq("code_hash", hash(code))
    .is("used_at", null)
    .select("id");
  if (error) throw new Error(`could not use the recovery code: ${error.message}`);
  return (data?.length ?? 0) > 0;
}

export async function clearRecoveryCodes(userId: string): Promise<void> {
  const { error } = await createAdminClient().from("merchant_recovery_codes").delete().eq("user_id", userId);
  if (error) throw new Error(`could not clear recovery codes: ${error.message}`);
}
