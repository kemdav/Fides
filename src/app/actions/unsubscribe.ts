"use server";

import { stopEmail } from "@/features/user-notifications/delivery";
import { unsubscribeInput } from "@/features/user-notifications/schema";
import type { UnsubscribeInput } from "@/features/user-notifications/schema";
import { limitByClient, MINUTES } from "@/lib/rate-limit";
import { fail } from "@/lib/result";
import type { ActionResult } from "@/lib/result";
import { safely } from "@/lib/safe-action";
import { firstIssue } from "@/lib/validations/fields";

/** public: the person may not be signed in, the token in their email stands for them */
export async function unsubscribeAction(input: UnsubscribeInput): Promise<ActionResult> {
  if (await limitByClient("unsubscribe", { limit: 20, windowMs: 10 * MINUTES })) {
    return fail("RATE_LIMITED", "Too many attempts. Please wait a few minutes and try again.");
  }
  const parsed = unsubscribeInput.safeParse(input);
  if (!parsed.success) return fail("VALIDATION", firstIssue(parsed.error));
  return safely<ActionResult>("notifications.unsubscribe", fail("INTERNAL", "That could not be saved. Please try again."), () => stopEmail(parsed.data));
}
