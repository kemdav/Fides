import "server-only";
import type { AdminIdentity } from "@/lib/admin/identity";
import { ServiceError } from "@/lib/applications/errors";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkCode, endOtherSessions, hasVerifiedFactor, passwordIsRight, removeFactor, saveDisplayName, savePassword, startEnrollment, verifiedFactorId, type TotpSetup } from "./queries";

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

export function startSecondStep(): Promise<TotpSetup> {
  return startEnrollment();
}

export async function confirmSecondStep(factorId: string, code: string): Promise<{ message: string }> {
  if (!(await checkCode(factorId, code))) throw new ServiceError("That code is not right. Check the app and try again.", 422);
  return { message: "Two-step verification is on. You will enter a code from your app each time you sign in." };
}

export async function disableSecondStep(admin: AdminIdentity, currentPassword: string): Promise<{ message: string }> {
  if (!(await passwordIsRight(admin.email, currentPassword))) throw new ServiceError("Your current password is incorrect.", 422);
  const factorId = await verifiedFactorId();
  if (!factorId) throw new ServiceError("Two-step verification is not on.", 409);
  await removeFactor(factorId);
  return { message: "Two-step verification is off." };
}

/** the sign-in step: the six digits from the app, for an account that has one */
export async function verifySignIn(code: string): Promise<boolean> {
  const factorId = await verifiedFactorId();
  return factorId ? checkCode(factorId, code) : false;
}
