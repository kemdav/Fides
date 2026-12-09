import { fail, ok, type ActionResult } from "../../lib/result.ts";
import { workspaceRoleFromLabel } from "../../lib/merchant/workspace-roles.ts";
import {
  calculateReviewRatingSummary,
  mapDbReviewToMerchantView,
  type DbReviewJoinRow,
} from "./mappers.ts";
import type {
  ListMerchantReviewsInput,
  MerchantReviewView,
  ModerateReviewInput,
  ReplyToReviewInput,
  ReviewRatingSummary,
  ReviewStatus,
  SubmitReviewInput,
} from "./schema.ts";

export type ReviewActorContext = {
  userId: string;
  tenantId: string;
  role: string;
};

export type OwnedAppointmentLookup = {
  id: string;
  customerId: string;
  staffId: string | null;
  status: string;
  tenantSlug: string | null;
};

export type TenantReviewLookup = {
  id: string;
  tenant_id: string;
  status: ReviewStatus;
  published_at: string | null;
  tenant_slug: string | null;
};

export type SubmitReviewDeps = {
  isTenantOpen: (tenantId: string) => Promise<boolean>;
  findOwnedAppointment: (
    userId: string,
    tenantId: string,
    appointmentId: string,
  ) => Promise<OwnedAppointmentLookup | null>;
  findExistingReview: (
    tenantId: string,
    appointmentId: string,
  ) => Promise<{ id: string } | null>;
  insertReview: (params: {
    tenantId: string;
    customerId: string;
    appointmentId: string;
    staffId: string | null;
    rating: number;
    comment: string | null;
  }) => Promise<{ id: string; status: ReviewStatus }>;
};

export type MerchantReviewModerationDeps = {
  listTenantReviews: (
    tenantId: string,
    filters: Omit<ListMerchantReviewsInput, "tenantId">,
  ) => Promise<DbReviewJoinRow[]>;
  findTenantReviewById: (
    tenantId: string,
    reviewId: string,
  ) => Promise<TenantReviewLookup | null>;
  updateModerationStatus: (
    tenantId: string,
    reviewId: string,
    status: "published" | "hidden",
    publishedAt: string | null,
  ) => Promise<{ id: string; status: ReviewStatus; published_at: string | null } | null>;
  updateMerchantReply: (
    tenantId: string,
    reviewId: string,
    merchantReply: string | null,
    repliedAt: string | null,
    repliedBy: string | null,
  ) => Promise<{ id: string; merchant_reply: string | null; replied_at: string | null } | null>;
  now?: () => string;
};

const SUSPENDED_TENANT_MESSAGE =
  "This business is suspended. Changes are turned off until it is reactivated.";

function isReviewModeratorRole(role: string): boolean {
  const normalized = workspaceRoleFromLabel(role);
  return normalized === "owner" || normalized === "admin";
}

function isUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  if ("code" in error && error.code === "23505") return true;
  if ("message" in error && typeof error.message === "string") {
    return error.message.includes("reviews_one_per_appointment_key");
  }
  return false;
}

export async function submitCustomerReviewWithDeps(
  deps: SubmitReviewDeps,
  userId: string,
  input: SubmitReviewInput,
): Promise<ActionResult<{ reviewId: string; status: "pending"; tenantSlug: string | null }>> {
  const open = await deps.isTenantOpen(input.tenantId);
  if (!open) {
    return fail("INVALID_STATE", SUSPENDED_TENANT_MESSAGE);
  }

  const owned = await deps.findOwnedAppointment(
    userId,
    input.tenantId,
    input.appointmentId,
  );
  if (!owned) {
    return fail("NOT_FOUND", "We could not find this appointment in your account.");
  }
  if (owned.status !== "completed") {
    return fail(
      "INVALID_STATE",
      "Only completed appointments can be reviewed.",
    );
  }

  const existing = await deps.findExistingReview(input.tenantId, input.appointmentId);
  if (existing) {
    return fail("CONFLICT", "You have already submitted a review for this appointment.");
  }

  try {
    const inserted = await deps.insertReview({
      tenantId: input.tenantId,
      customerId: owned.customerId,
      appointmentId: owned.id,
      staffId: owned.staffId,
      rating: input.rating,
      comment: input.comment,
    });
    return ok(
      {
        reviewId: inserted.id,
        status: "pending",
        tenantSlug: owned.tenantSlug,
      },
      "Thank you! Your review has been submitted and is pending moderation.",
    );
  } catch (error: unknown) {
    if (isUniqueViolation(error)) {
      return fail("CONFLICT", "You have already submitted a review for this appointment.");
    }
    throw error;
  }
}

export async function listMerchantReviewsWithDeps(
  deps: Pick<MerchantReviewModerationDeps, "listTenantReviews">,
  ctx: ReviewActorContext,
  input: ListMerchantReviewsInput,
): Promise<ActionResult<{ reviews: MerchantReviewView[]; summary: ReviewRatingSummary }>> {
  if (!isReviewModeratorRole(ctx.role)) {
    return fail("FORBIDDEN", "Only owners and admins can manage customer reviews.");
  }

  const rows = await deps.listTenantReviews(ctx.tenantId, {
    status: input.status,
    rating: input.rating,
    search: input.search,
  });

  const reviews = rows.map(mapDbReviewToMerchantView);
  const summary = calculateReviewRatingSummary(reviews.map((review) => review.rating));
  return ok({ reviews, summary });
}

export async function moderateMerchantReviewWithDeps(
  deps: Pick<MerchantReviewModerationDeps, "findTenantReviewById" | "updateModerationStatus" | "now">,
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
  if (!isReviewModeratorRole(ctx.role)) {
    return fail("FORBIDDEN", "Only owners and admins can moderate customer reviews.");
  }

  const existing = await deps.findTenantReviewById(ctx.tenantId, input.reviewId);
  if (!existing || existing.tenant_id !== ctx.tenantId) {
    return fail("NOT_FOUND", "Review not found.");
  }

  const nowIso = deps.now ? deps.now() : new Date().toISOString();
  const nextPublishedAt =
    input.status === "published" ? (existing.published_at ?? nowIso) : existing.published_at;

  const updated = await deps.updateModerationStatus(
    ctx.tenantId,
    input.reviewId,
    input.status,
    nextPublishedAt,
  );
  if (!updated) {
    return fail("NOT_FOUND", "Review not found.");
  }

  return ok(
    {
      reviewId: updated.id,
      status: input.status,
      publishedAt: updated.published_at,
      tenantSlug: existing.tenant_slug,
    },
    input.status === "published" ? "Review approved and published." : "Review hidden from storefront.",
  );
}

export async function replyToMerchantReviewWithDeps(
  deps: Pick<MerchantReviewModerationDeps, "findTenantReviewById" | "updateMerchantReply" | "now">,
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
  if (!isReviewModeratorRole(ctx.role)) {
    return fail("FORBIDDEN", "Only owners and admins can reply to customer reviews.");
  }

  const existing = await deps.findTenantReviewById(ctx.tenantId, input.reviewId);
  if (!existing || existing.tenant_id !== ctx.tenantId) {
    return fail("NOT_FOUND", "Review not found.");
  }

  const nowIso = deps.now ? deps.now() : new Date().toISOString();
  const repliedAt = input.reply ? nowIso : null;
  const repliedBy = input.reply ? ctx.userId : null;

  const updated = await deps.updateMerchantReply(
    ctx.tenantId,
    input.reviewId,
    input.reply,
    repliedAt,
    repliedBy,
  );
  if (!updated) {
    return fail("NOT_FOUND", "Review not found.");
  }

  return ok(
    {
      reviewId: updated.id,
      merchantReply: updated.merchant_reply,
      repliedAt: updated.replied_at,
      tenantSlug: existing.tenant_slug,
    },
    updated.merchant_reply ? "Reply saved." : "Reply removed.",
  );
}
