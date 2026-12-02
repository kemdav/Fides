import "server-only";
import type { AdminIdentity } from "@/lib/admin/identity";
import { ServiceError } from "@/lib/applications/errors";
import { createAdminClient } from "@/lib/supabase/admin";
import { randomInt } from "node:crypto";
import { secretHash } from "@/lib/auth/secret-hash";
import {
  checkCode,
  countRecoveryCodes,
  deleteAllFactors,
  deleteRecoveryCodes,
  endOtherSessions,
  hasVerifiedFactor,
  passwordIsRight,
  removeFactor,
  replaceRecoveryCodes,
  saveDisplayName,
  savePassword,
  spendRecoveryCode,
  startEnrollment,
  verifiedFactorId,
  type TotpSetup,
} from "./queries";

export async function updateProfile(admin: AdminIdentity, displayName: string): Promise<{ message: string }> {
  await saveDisplayName(createAdminClient(), admin.id, displayName);
  return { message: "Your name was saved." };
}

export async function changePassword(admin: AdminIdentity, currentPassword: string, newPassword: string): Promise<{ message: string }> {
  if (!(await passwordIsRight(admin.email, currentPassword))) throw new ServiceError("Your current password is incorrect.", 422);
  await savePassword(newPassword);
  await endOtherSessions();
  return { message: "Your password was changed. Other devices were signed out." };
}

export function secondStepEnabled(): Promise<boolean> {
  return hasVerifiedFactor();
}

export function startSecondStep(admin: AdminIdentity): Promise<TotpSetup> {
  return startEnrollment(admin.email);
}

// no 0, O, 1 or I, so a code copied by hand is hard to mistype
const RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const RECOVERY_COUNT = 10;
const normalizeRecovery = (value: string) => value.replace(/[\s-]/g, "").toUpperCase();
const hashRecovery = (value: string) => secretHash("admin-recovery", normalizeRecovery(value));

function newRecoveryCode(): string {
  const pick = () => Array.from({ length: 5 }, () => RECOVERY_ALPHABET[randomInt(RECOVERY_ALPHABET.length)]).join("");
  return `${pick()}-${pick()}`;
}

/** ten new codes replace any older ones. the plain codes are shown once and never stored */
async function issueRecoveryCodes(userId: string): Promise<string[]> {
  const codes = Array.from({ length: RECOVERY_COUNT }, newRecoveryCode);
  await replaceRecoveryCodes(createAdminClient(), userId, codes.map(hashRecovery));
  return codes;
}

export async function confirmSecondStep(admin: AdminIdentity, factorId: string, code: string): Promise<{ message: string; recoveryCodes: string[] }> {
  if (!(await checkCode(factorId, code))) throw new ServiceError("That code is not right. Check the app and try again.", 422);
  return {
    message: "Two-step verification is on. You will enter a code from your app each time you sign in.",
    recoveryCodes: await issueRecoveryCodes(admin.id),
  };
}

export async function newRecoveryCodes(admin: AdminIdentity, currentPassword: string): Promise<{ message: string; recoveryCodes: string[] }> {
  if (!(await passwordIsRight(admin.email, currentPassword))) throw new ServiceError("Your current password is incorrect.", 422);
  if (!(await hasVerifiedFactor())) throw new ServiceError("Turn on two-step verification first.", 409);
  return { message: "New recovery codes are ready. The old ones no longer work.", recoveryCodes: await issueRecoveryCodes(admin.id) };
}

export function recoveryCodesLeft(userId: string): Promise<number> {
  return countRecoveryCodes(createAdminClient(), userId);
}

/** signing in with a recovery code turns two-step verification off, so the admin can set it up again */
export async function signInWithRecoveryCode(userId: string, code: string): Promise<boolean> {
  const admin = createAdminClient();
  if (!(await spendRecoveryCode(admin, userId, hashRecovery(code)))) return false;
  await deleteAllFactors(admin, userId);
  await deleteRecoveryCodes(admin, userId);
  return true;
}

export async function disableSecondStep(admin: AdminIdentity, currentPassword: string): Promise<{ message: string }> {
  if (!(await passwordIsRight(admin.email, currentPassword))) throw new ServiceError("Your current password is incorrect.", 422);
  const factorId = await verifiedFactorId();
  if (!factorId) throw new ServiceError("Two-step verification is not on.", 409);
  await removeFactor(factorId);
  await deleteRecoveryCodes(createAdminClient(), admin.id);
  return { message: "Two-step verification is off." };
}

/** the sign-in step: the six digits from the app, for an account that has one */
export async function verifySignIn(code: string): Promise<boolean> {
  const factorId = await verifiedFactorId();
  return factorId ? checkCode(factorId, code) : false;
}
