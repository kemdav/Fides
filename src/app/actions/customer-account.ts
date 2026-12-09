"use server";

import { z } from "zod";
import { deleteOwnAccount } from "@/features/customer-privacy/service";
import { ServiceError } from "@/lib/applications/errors";
import { logError } from "@/lib/log";
import { codeForStatus, fail, ok, type ActionResult } from "@/lib/result";
import { limitByClient, MINUTES } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { passwordIsRight } from "@/lib/supabase/verify-password";

const input = z.object({ password: z.string().min(1, "Enter your password.").max(200) });

/** deletes the signed-in customer's login and their personal data at every business */
export async function deleteMyAccountAction(raw: unknown): Promise<ActionResult<{ message: string }>> {
  const parsed = input.safeParse(raw);
  if (!parsed.success) return fail("VALIDATION", parsed.error.issues[0]?.message ?? "Enter your password.");
  if (await limitByClient("customer-delete-account", { limit: 5, windowMs: 15 * MINUTES })) {
    return fail("RATE_LIMITED", "Too many attempts. Please wait a few minutes and try again.");
  }
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    const user = data.user;
    if (!user?.email) return fail("UNAUTHENTICATED", "Your session has expired. Please log in again.");
    if (!(await passwordIsRight(user.email, parsed.data.password))) return fail("VALIDATION", "That password is not correct.", { password: "That password is not correct." });
    await deleteOwnAccount(user.id);
    await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
    return ok({ message: "Your account was deleted." });
  } catch (error) {
    if (error instanceof ServiceError) return fail(codeForStatus(error.status), error.message);
    logError("customer.delete-account", error);
    return fail("INTERNAL", "Something went wrong. Please try again.");
  }
}
