import "server-only";

import { isTenantOpen } from "@/lib/merchant/tenant-status";
import type { ActionResult } from "@/lib/result";
import {
  calculateReviewRatingSummary,
  mapDbReviewToPublicView,
} from "./mappers";
import {
  findCustomerCompletedAppointment,
  findExistingReviewByAppointment,
  findTenantReviewById,
  insertCustomerReview,
  listPublicPublishedReviews,
  listTenantReviewsForModeration,
  updateReviewMerchantReply,
  updateReviewModerationStatus,
  type AppSupabase,
} from "./queries";
import type {
  ListMerchantReviewsInput,
  MerchantReviewView,
  ModerateReviewInput,
  ReplyToReviewInput,
  ReviewRatingSummary,
  StorefrontReviewsData,
  SubmitReviewInput,
} from "./schema";
import {
  listMerchantReviewsWithDeps,
  moderateMerchantReviewWithDeps,
  replyToMerchantReviewWithDeps,
  submitCustomerReviewWithDeps,
  type ReviewActorContext,
} from "./service-rules";

export type { ReviewActorContext };

export async function submitCustomerReview(
  supabase: AppSupabase,
  userId: string,
  input: SubmitReviewInput,
): Promise<ActionResult<{ reviewId: string; status: "pending"; tenantSlug: string | null }>> {
  return submitCustomerReviewWithDeps(
    {
      isTenantOpen: (tenantId) => isTenantOpen(supabase, tenantId),
      findOwnedAppointment: (uid, tenantId, appointmentId) =>
        findCustomerCompletedAppointment(supabase, uid, tenantId, appointmentId),
      findExistingReview: (tenantId, appointmentId) =>
        findExistingReviewByAppointment(supabase, tenantId, appointmentId),
      insertReview: (params) => insertCustomerReview(supabase, params),
    },
    userId,
    input,
  );
}

export async function listMerchantReviews(
  supabase: AppSupabase,
  ctx: ReviewActorContext,
  input: ListMerchantReviewsInput,
): Promise<ActionResult<{ reviews: MerchantReviewView[]; summary: ReviewRatingSummary }>> {
  return listMerchantReviewsWithDeps(
    {
      listTenantReviews: (tenantId, filters) =>
        listTenantReviewsForModeration(supabase, tenantId, filters),
    },
    ctx,
    input,
  );
}

export async function moderateMerchantReview(
  supabase: AppSupabase,
  ctx: ReviewActorContext,
  input: ModerateReviewInput,
): Promise<
  ActionResult<{
    reviewId: string;
    status: "published" | "hidden";
    publishedAt: string | null;
    tenantSlug: string | null;
  }>
> {
  return moderateMerchantReviewWithDeps(
    {
      findTenantReviewById: (tenantId, reviewId) =>
        findTenantReviewById(supabase, tenantId, reviewId),
      updateModerationStatus: (tenantId, reviewId, status, publishedAt) =>
        updateReviewModerationStatus(supabase, tenantId, reviewId, status, publishedAt),
    },
    ctx,
    input,
  );
}

export async function replyToMerchantReview(
  supabase: AppSupabase,
  ctx: ReviewActorContext,
  input: ReplyToReviewInput,
): Promise<
  ActionResult<{
    reviewId: string;
    merchantReply: string | null;
    repliedAt: string | null;
    tenantSlug: string | null;
  }>
> {
  return replyToMerchantReviewWithDeps(
    {
      findTenantReviewById: (tenantId, reviewId) =>
        findTenantReviewById(supabase, tenantId, reviewId),
      updateMerchantReply: (tenantId, reviewId, reply, repliedAt, repliedBy) =>
        updateReviewMerchantReply(supabase, tenantId, reviewId, reply, repliedAt, repliedBy),
    },
    ctx,
    input,
  );
}

export async function getStorefrontReviews(
  tenantId: string,
): Promise<StorefrontReviewsData> {
  const rows = await listPublicPublishedReviews(tenantId);
  const reviews = rows.map(mapDbReviewToPublicView);
  const summary = calculateReviewRatingSummary(reviews.map((review) => review.rating));
  return { reviews, summary };
}
