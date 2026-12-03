"use server";

// public actions for the applicant's private link: rate limited, validated, no sign-in.
import { newLinkInput, submitUpdateInput } from "@/features/application-updates/schema";
import { renewExpiredLink, submitUpdate } from "@/features/application-updates/service";
import { ServiceError } from "@/lib/applications/errors";
import { logError } from "@/lib/log";
import { limitByClient, MINUTES } from "@/lib/rate-limit";
import { codeForStatus, fail, ok, type ActionResult } from "@/lib/result";

function failure(scope: string, error: unknown): ActionResult {
  if (error instanceof ServiceError && error.status < 500) return fail(codeForStatus(error.status), error.message);
  logError(scope, error);
  return fail("INTERNAL", error instanceof ServiceError ? error.message : "Something went wrong. Please try again.");
}

export async function submitApplicationUpdateAction(input: unknown): Promise<ActionResult> {
  if (await limitByClient("application-update", { limit: 10, windowMs: 15 * MINUTES })) {
    return fail("RATE_LIMITED", "Too many attempts. Please try again later.");
  }
  const parsed = submitUpdateInput.safeParse(input);
  if (!parsed.success) return fail("VALIDATION", "Check every document and detail on the list and try again.");
  try {
    // no revalidatePath: it would re-render this page, which would then see a used link and replace
    // the confirmation. admin pages are rendered fresh on every visit anyway.
    await submitUpdate(parsed.data.token, parsed.data.documents, parsed.data.business);
    return ok(undefined);
  } catch (error) {
    return failure("application-update.submit", error);
  }
}

export async function requestNewUpdateLinkAction(input: unknown): Promise<ActionResult> {
  if (await limitByClient("application-update-link", { limit: 3, windowMs: 60 * MINUTES })) {
    return fail("RATE_LIMITED", "Too many attempts. Please try again later.");
  }
  const parsed = newLinkInput.safeParse(input);
  if (!parsed.success) return fail("VALIDATION", "This link is not valid.");
  try {
    await renewExpiredLink(parsed.data.token);
    return ok(undefined);
  } catch (error) {
    return failure("application-update.renew", error);
  }
}
