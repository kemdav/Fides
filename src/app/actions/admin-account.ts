"use server";

import { revalidatePath } from "next/cache";
import type { TotpSetup } from "@/features/admin-account/queries";
import { changePassword, confirmSecondStep, disableSecondStep, newRecoveryCodes, startSecondStep, updateProfile } from "@/features/admin-account/service";
import { confirmMfaInput, disableMfaInput, newRecoveryCodesInput, passwordInput, profileInput, startMfaInput } from "@/features/admin-account/schema";
import { logAdminEvent } from "@/features/activity/service";
import { adminAction } from "@/lib/admin/action";
import { ServiceError } from "@/lib/applications/errors";
import { limitByClient, MINUTES } from "@/lib/rate-limit";
import type { ActionResult } from "@/lib/result";

export async function updateProfileAction(input: unknown): Promise<ActionResult<null>> {
  return adminAction("update-profile", profileInput, input, async ({ displayName }, admin) => {
    const outcome = await updateProfile(admin, displayName);
    revalidatePath("/admin", "layout");
    return { value: null, message: outcome.message };
  });
}

export async function changePasswordAction(input: unknown): Promise<ActionResult<null>> {
  return adminAction("change-password", passwordInput, input, async ({ currentPassword, newPassword }, admin) => {
    if (await limitByClient("admin-password", { limit: 5, windowMs: 15 * MINUTES }, admin.id)) {
      throw new ServiceError("Too many attempts. Please wait a few minutes and try again.", 429);
    }
    const outcome = await changePassword(admin, currentPassword, newPassword);
    await logAdminEvent(admin.id, "Password changed");
    return { value: null, message: outcome.message };
  });
}

export async function startMfaAction(): Promise<ActionResult<TotpSetup>> {
  return adminAction("start-mfa", startMfaInput, {}, async (_input, admin) => {
    if (await limitByClient("admin-mfa-setup", { limit: 10, windowMs: 15 * MINUTES }, admin.id)) throw new ServiceError("Too many attempts. Please wait a few minutes and try again.", 429);
    return { value: await startSecondStep(admin) };
  });
}

export async function confirmMfaAction(input: unknown): Promise<ActionResult<{ recoveryCodes: string[] }>> {
  return adminAction("confirm-mfa", confirmMfaInput, input, async ({ factorId, code }, admin) => {
    if (await limitByClient("admin-mfa-setup", { limit: 10, windowMs: 15 * MINUTES }, admin.id)) throw new ServiceError("Too many attempts. Please wait a few minutes and try again.", 429);
    const outcome = await confirmSecondStep(admin, factorId, code);
    await logAdminEvent(admin.id, "Two-step verification turned on");
    revalidatePath("/admin/account");
    return { value: { recoveryCodes: outcome.recoveryCodes }, message: outcome.message };
  });
}

export async function disableMfaAction(input: unknown): Promise<ActionResult<null>> {
  return adminAction("disable-mfa", disableMfaInput, input, async ({ currentPassword }, admin) => {
    if (await limitByClient("admin-password", { limit: 5, windowMs: 15 * MINUTES }, admin.id)) throw new ServiceError("Too many attempts. Please wait a few minutes and try again.", 429);
    const outcome = await disableSecondStep(admin, currentPassword);
    await logAdminEvent(admin.id, "Two-step verification turned off");
    revalidatePath("/admin/account");
    return { value: null, message: outcome.message };
  });
}

export async function newRecoveryCodesAction(input: unknown): Promise<ActionResult<{ recoveryCodes: string[] }>> {
  return adminAction("new-recovery-codes", newRecoveryCodesInput, input, async ({ currentPassword }, admin) => {
    if (await limitByClient("admin-password", { limit: 5, windowMs: 15 * MINUTES }, admin.id)) throw new ServiceError("Too many attempts. Please wait a few minutes and try again.", 429);
    const outcome = await newRecoveryCodes(admin, currentPassword);
    await logAdminEvent(admin.id, "Recovery codes renewed");
    revalidatePath("/admin/account");
    return { value: { recoveryCodes: outcome.recoveryCodes }, message: outcome.message };
  });
}
