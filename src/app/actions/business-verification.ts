"use server";

import { revalidatePath } from "next/cache";
import {
  capabilityInput,
  documentLinkInput,
  reviewInput,
  submitDocumentInput,
  uploadTargetInput,
} from "@/features/business-verification/schema";
import {
  createReviewLink,
  createUploadTarget,
  enableCapability,
  reviewDocument,
  submitDocument,
} from "@/features/business-verification/service";
import { adminAction } from "@/lib/admin/action";
import type { AdminOutcome } from "@/features/admin/run";
import { merchantAction } from "@/lib/merchant/action";
import { limitByClient, MINUTES } from "@/lib/rate-limit";
import { fail, type ActionResult } from "@/lib/result";

export async function requestVerificationUploadAction(raw: unknown): Promise<ActionResult<{ path: string; url: string }>> {
  if (await limitByClient("verification-upload", { limit: 60, windowMs: 15 * MINUTES })) {
    return fail("RATE_LIMITED", "Too many uploads. Please try again in a few minutes.");
  }
  return merchantAction("upload", uploadTargetInput, raw, (input, access) => createUploadTarget(access, input));
}

export async function submitVerificationDocumentAction(raw: unknown): Promise<ActionResult<{ message: string }>> {
  const result = await merchantAction("submit", submitDocumentInput, raw, (input, access) => submitDocument(access, input));
  if (result.ok) revalidatePath("/", "layout");
  return result;
}

export async function enableCapabilityAction(raw: unknown): Promise<ActionResult<{ message: string }>> {
  const result = await merchantAction("enable", capabilityInput, raw, (input, access, supabase) =>
    enableCapability(access, supabase, input.capability)
  );
  if (result.ok) revalidatePath("/", "layout");
  return result;
}

export async function reviewVerificationDocumentAction(raw: unknown): Promise<ActionResult<{ message: string }>> {
  const result = await adminAction("review-business-document", reviewInput, raw, async (input, admin): Promise<AdminOutcome<{ message: string }>> => {
    const done = await reviewDocument(admin, input);
    return { value: done, message: done.message };
  });
  if (result.ok) revalidatePath("/admin/business-documents");
  return result;
}

export async function verificationDocumentLinkAction(raw: unknown): Promise<ActionResult<{ url: string; fileName: string }>> {
  return adminAction("business-document-link", documentLinkInput, raw, async (input) => ({ value: await createReviewLink(input.id) }));
}
