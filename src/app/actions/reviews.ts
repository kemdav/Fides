"use server";

import { revalidatePath } from "next/cache";
import {
  listMerchantReviews,
  listMerchantReviewsInputSchema,
  moderateMerchantReview,
  moderateReviewInputSchema,
  replyToMerchantReview,
  replyToReviewInputSchema,
  submitCustomerReview,
  submitReviewInputSchema,
  type MerchantReviewView,
  type ReviewRatingSummary,
} from "@/features/reviews";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { fail, fieldErrorsFrom, type ActionResult } from "@/lib/result";
import { safely } from "@/lib/safe-action";
import { createClient } from "@/lib/supabase/server";

function revalidateReviewPaths(slug: string | null): void {
  if (!slug) return;
  revalidatePath(`/${slug}`);
  revalidatePath(`/${slug}/dashboard/reviews`);
  revalidatePath(`/${slug}/dashboard/settings/website`);
  revalidatePath(`/${slug}/customer/dashboard`);
  revalidatePath(`/${slug}/customer/appointments`);
}

export async function submitCustomerReviewAction(
  rawInput: unknown,
): Promise<ActionResult<{ reviewId: string; status: "pending" }>> {
  return safely(
    "reviews.submitCustomerReview",
    fail("INTERNAL", "Unable to submit your review right now. Please try again."),
    async () => {
      const parsed = submitReviewInputSchema.safeParse(rawInput);
      if (!parsed.success) {
        return fail(
          "VALIDATION",
          parsed.error.issues[0]?.message ?? "Check your review details and try again.",
          fieldErrorsFrom(parsed.error.issues),
        );
      }

      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        return fail("UNAUTHENTICATED", "Sign in to submit a review.");
      }

      const result = await submitCustomerReview(supabase, user.id, parsed.data);
      if (!result.ok) return result;

      revalidateReviewPaths(result.value.tenantSlug);
      return {
        ok: true,
        value: {
          reviewId: result.value.reviewId,
          status: result.value.status,
        },
        message: result.message,
      };
    },
  );
}

export async function listMerchantReviewsAction(
  rawInput: unknown,
): Promise<ActionResult<{ reviews: MerchantReviewView[]; summary: ReviewRatingSummary }>> {
  return safely(
    "reviews.listMerchantReviews",
    fail("INTERNAL", "Unable to load customer reviews right now."),
    async () => {
      const parsed = listMerchantReviewsInputSchema.safeParse(rawInput);
      if (!parsed.success) {
        return fail(
          "VALIDATION",
          parsed.error.issues[0]?.message ?? "Invalid review filter.",
          fieldErrorsFrom(parsed.error.issues),
        );
      }

      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        return fail("UNAUTHENTICATED", "Your session has expired. Please log in again.");
      }

      const access = await resolveTenantAccess(supabase, parsed.data.tenantId);
      if (!access) {
        return fail("FORBIDDEN", "You do not have permission to view reviews for this workspace.");
      }

      return listMerchantReviews(supabase, access, parsed.data);
    },
  );
}

export async function moderateReviewAction(
  rawInput: unknown,
): Promise<ActionResult<{ reviewId: string; status: "published" | "hidden"; publishedAt: string | null }>> {
  return safely(
    "reviews.moderateReview",
    fail("INTERNAL", "Unable to update review status right now."),
    async () => {
      const parsed = moderateReviewInputSchema.safeParse(rawInput);
      if (!parsed.success) {
        return fail(
          "VALIDATION",
          parsed.error.issues[0]?.message ?? "Invalid moderation request.",
          fieldErrorsFrom(parsed.error.issues),
        );
      }

      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        return fail("UNAUTHENTICATED", "Your session has expired. Please log in again.");
      }

      const access = await resolveTenantAccess(supabase, parsed.data.tenantId);
      if (!access) {
        return fail("FORBIDDEN", "You do not have permission to moderate reviews for this workspace.");
      }

      const result = await moderateMerchantReview(supabase, access, parsed.data);
      if (!result.ok) return result;

      revalidateReviewPaths(result.value.tenantSlug);
      return {
        ok: true,
        value: {
          reviewId: result.value.reviewId,
          status: result.value.status,
          publishedAt: result.value.publishedAt,
        },
        message: result.message,
      };
    },
  );
}

export async function replyToReviewAction(
  rawInput: unknown,
): Promise<ActionResult<{ reviewId: string; merchantReply: string | null; repliedAt: string | null }>> {
  return safely(
    "reviews.replyToReview",
    fail("INTERNAL", "Unable to save your reply right now."),
    async () => {
      const parsed = replyToReviewInputSchema.safeParse(rawInput);
      if (!parsed.success) {
        return fail(
          "VALIDATION",
          parsed.error.issues[0]?.message ?? "Check your reply and try again.",
          fieldErrorsFrom(parsed.error.issues),
        );
      }

      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        return fail("UNAUTHENTICATED", "Your session has expired. Please log in again.");
      }

      const access = await resolveTenantAccess(supabase, parsed.data.tenantId);
      if (!access) {
        return fail("FORBIDDEN", "You do not have permission to reply to reviews for this workspace.");
      }

      const result = await replyToMerchantReview(supabase, access, parsed.data);
      if (!result.ok) return result;

      revalidateReviewPaths(result.value.tenantSlug);
      return {
        ok: true,
        value: {
          reviewId: result.value.reviewId,
          merchantReply: result.value.merchantReply,
          repliedAt: result.value.repliedAt,
        },
        message: result.message,
      };
    },
  );
}
