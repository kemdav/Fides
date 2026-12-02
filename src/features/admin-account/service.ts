import "server-only";
import type { AdminIdentity } from "@/lib/admin/identity";
import { ServiceError } from "@/lib/applications/errors";
import { createAdminClient } from "@/lib/supabase/admin";
import { endOtherSessions, passwordIsRight, savePassword, saveDisplayName } from "./queries";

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
