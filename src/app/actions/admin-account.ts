"use server";

import { revalidatePath } from "next/cache";
import { changePassword, updateProfile } from "@/features/admin-account/service";
import { passwordInput, profileInput } from "@/features/admin-account/schema";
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
    return { value: null, message: outcome.message };
  });
}
