import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calculateReviewRatingSummary,
  mapDbReviewToMerchantView,
  mapDbReviewToPublicView,
  toSafeCustomerDisplayName,
  toStorefrontReviewItem,
  type DbReviewJoinRow,
} from "../../features/reviews/mappers.ts";
import {
  MERCHANT_REPLY_MAX_LENGTH,
  REVIEW_COMMENT_MAX_LENGTH,
  listMerchantReviewsInputSchema,
  moderateReviewInputSchema,
  replyToReviewInputSchema,
  submitReviewInputSchema,
} from "../../features/reviews/schema.ts";
import {
  listMerchantReviewsWithDeps,
  moderateMerchantReviewWithDeps,
  replyToMerchantReviewWithDeps,
  submitCustomerReviewWithDeps,
  type SubmitReviewDeps,
} from "../../features/reviews/service-rules.ts";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";
const USER_ID = "33333333-3333-4333-8333-333333333333";
const CUSTOMER_ID = "44444444-4444-4444-8444-444444444444";
const APPOINTMENT_ID = "55555555-5555-4555-8555-555555555555";
const STAFF_ID = "66666666-6666-4666-8666-666666666666";
const REVIEW_ID = "77777777-7777-4777-8777-777777777777";

function makeJoinRow(overrides: Partial<DbReviewJoinRow> = {}): DbReviewJoinRow {
  return {
    id: REVIEW_ID,
    tenant_id: TENANT_A,
    customer_id: CUSTOMER_ID,
    appointment_id: APPOINTMENT_ID,
    staff_id: STAFF_ID,
    rating: 5,
    comment: "Great facial and calm atmosphere.",
    status: "published",
    published_at: "2026-12-01T10:00:00.000Z",
    merchant_reply: "Thank you for visiting us!",
    replied_at: "2026-12-01T12:00:00.000Z",
    replied_by: USER_ID,
    created_at: "2026-12-01T09:00:00.000Z",
    updated_at: "2026-12-01T12:00:00.000Z",
    customer_full_name: "Lara Mendoza",
    staff_full_name: "Ana Santos",
    service_name: "Hydrating Facial",
    appointment_starts_at: "2026-12-01T07:00:00.000Z",
    ...overrides,
  };
}

describe("reviews Zod schemas", () => {
  it("validates customer review submission inputs and trims blank comments", () => {
    const valid = submitReviewInputSchema.safeParse({
      tenantId: TENANT_A,
      appointmentId: APPOINTMENT_ID,
      rating: 5,
      comment: "  Loved the service!  ",
    });
    assert.equal(valid.success, true);
    if (valid.success) {
      assert.equal(valid.data.comment, "Loved the service!");
    }

    const blankComment = submitReviewInputSchema.safeParse({
      tenantId: TENANT_A,
      appointmentId: APPOINTMENT_ID,
      rating: 4,
      comment: "   ",
    });
    assert.equal(blankComment.success, true);
    if (blankComment.success) {
      assert.equal(blankComment.data.comment, null);
    }

    assert.equal(
      submitReviewInputSchema.safeParse({
        tenantId: TENANT_A,
        appointmentId: APPOINTMENT_ID,
        rating: 0,
      }).success,
      false,
    );
    assert.equal(
      submitReviewInputSchema.safeParse({
        tenantId: TENANT_A,
        appointmentId: APPOINTMENT_ID,
        rating: 6,
      }).success,
      false,
    );
    assert.equal(
      submitReviewInputSchema.safeParse({
        tenantId: TENANT_A,
        appointmentId: APPOINTMENT_ID,
        rating: 4.5,
      }).success,
      false,
    );
    assert.equal(
      submitReviewInputSchema.safeParse({
        tenantId: TENANT_A,
        appointmentId: APPOINTMENT_ID,
        rating: 5,
        comment: "a".repeat(REVIEW_COMMENT_MAX_LENGTH + 1),
      }).success,
      false,
    );
  });

  it("validates moderation, reply, and filter schemas", () => {
    const filter = listMerchantReviewsInputSchema.safeParse({
      tenantId: TENANT_A,
      search: "   ",
    });
    assert.equal(filter.success, true);
    if (filter.success) {
      assert.equal(filter.data.status, "all");
      assert.equal(filter.data.search, undefined);
    }

    assert.equal(
      moderateReviewInputSchema.safeParse({
        tenantId: TENANT_A,
        reviewId: REVIEW_ID,
        status: "published",
      }).success,
      true,
    );
    assert.equal(
      moderateReviewInputSchema.safeParse({
        tenantId: TENANT_A,
        reviewId: REVIEW_ID,
        status: "pending",
      }).success,
      false,
    );

    const clearedReply = replyToReviewInputSchema.safeParse({
      tenantId: TENANT_A,
      reviewId: REVIEW_ID,
      reply: "   ",
    });
    assert.equal(clearedReply.success, true);
    if (clearedReply.success) {
      assert.equal(clearedReply.data.reply, null);
    }

    assert.equal(
      replyToReviewInputSchema.safeParse({
        tenantId: TENANT_A,
        reviewId: REVIEW_ID,
        reply: "x".repeat(MERCHANT_REPLY_MAX_LENGTH + 1),
      }).success,
      false,
    );
  });
});

describe("reviews mappers and aggregate rating summary", () => {
  it("formats safe customer display names without exposing full surnames", () => {
    assert.equal(toSafeCustomerDisplayName("Lara Mendoza"), "Lara M.");
    assert.equal(toSafeCustomerDisplayName("  Ana   Maria   Santos  "), "Ana S.");
    assert.equal(toSafeCustomerDisplayName("Cher"), "Cher");
    assert.equal(toSafeCustomerDisplayName("   "), "Verified Customer");
    assert.equal(toSafeCustomerDisplayName(null), "Verified Customer");
  });

  it("calculates aggregate rating summary including the zero-review edge case", () => {
    assert.deepEqual(calculateReviewRatingSummary([]), {
      averageRating: 0,
      totalCount: 0,
      breakdown: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    });

    assert.deepEqual(calculateReviewRatingSummary([5, 4, 5, 3]), {
      averageRating: 4.25,
      totalCount: 4,
      breakdown: { 1: 0, 2: 0, 3: 1, 4: 1, 5: 2 },
    });

    assert.deepEqual(calculateReviewRatingSummary([5, 5, 4]), {
      averageRating: 4.67,
      totalCount: 3,
      breakdown: { 1: 0, 2: 0, 3: 0, 4: 1, 5: 2 },
    });
  });

  it("maps database rows to public, merchant, and storefront views", () => {
    const row = makeJoinRow();
    const publicView = mapDbReviewToPublicView(row);
    assert.equal(publicView.customerName, "Lara M.");
    assert.equal(publicView.serviceName, "Hydrating Facial");
    assert.equal(publicView.staffName, "Ana Santos");

    const merchantView = mapDbReviewToMerchantView(row);
    assert.equal(merchantView.customerName, "Lara Mendoza");
    assert.equal(merchantView.status, "published");

    const storefrontItem = toStorefrontReviewItem(publicView);
    assert.equal(storefrontItem.status, "approved");
    assert.equal(storefrontItem.customer, "Lara M.");
    assert.equal(storefrontItem.reply, "Thank you for visiting us!");
  });
});

describe("reviews submission and moderation service rules", () => {
  function baseSubmitDeps(overrides: Partial<SubmitReviewDeps> = {}): SubmitReviewDeps {
    return {
      isTenantOpen: async () => true,
      findOwnedAppointment: async () => ({
        id: APPOINTMENT_ID,
        customerId: CUSTOMER_ID,
        staffId: STAFF_ID,
        status: "completed",
        tenantSlug: "bella-vita",
      }),
      findExistingReview: async () => null,
      insertReview: async () => ({ id: REVIEW_ID, status: "pending" }),
      ...overrides,
    };
  }

  it("allows an authenticated customer to submit a review for their completed appointment", async () => {
    const result = await submitCustomerReviewWithDeps(baseSubmitDeps(), USER_ID, {
      tenantId: TENANT_A,
      appointmentId: APPOINTMENT_ID,
      rating: 5,
      comment: "Wonderful experience!",
    });
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.value.reviewId, REVIEW_ID);
      assert.equal(result.value.status, "pending");
      assert.equal(result.value.tenantSlug, "bella-vita");
    }
  });

  it("rejects reviews for non-completed, unowned, or suspended-tenant appointments", async () => {
    const suspended = await submitCustomerReviewWithDeps(
      baseSubmitDeps({ isTenantOpen: async () => false }),
      USER_ID,
      { tenantId: TENANT_A, appointmentId: APPOINTMENT_ID, rating: 5, comment: null },
    );
    assert.equal(suspended.ok, false);
    if (!suspended.ok) assert.equal(suspended.code, "INVALID_STATE");

    const notOwned = await submitCustomerReviewWithDeps(
      baseSubmitDeps({ findOwnedAppointment: async () => null }),
      USER_ID,
      { tenantId: TENANT_A, appointmentId: APPOINTMENT_ID, rating: 5, comment: null },
    );
    assert.equal(notOwned.ok, false);
    if (!notOwned.ok) assert.equal(notOwned.code, "NOT_FOUND");

    const notCompleted = await submitCustomerReviewWithDeps(
      baseSubmitDeps({
        findOwnedAppointment: async () => ({
          id: APPOINTMENT_ID,
          customerId: CUSTOMER_ID,
          staffId: STAFF_ID,
          status: "confirmed",
          tenantSlug: "bella-vita",
        }),
      }),
      USER_ID,
      { tenantId: TENANT_A, appointmentId: APPOINTMENT_ID, rating: 5, comment: null },
    );
    assert.equal(notCompleted.ok, false);
    if (!notCompleted.ok) assert.equal(notCompleted.code, "INVALID_STATE");
  });

  it("rejects duplicate reviews per appointment cleanly", async () => {
    const precheckDuplicate = await submitCustomerReviewWithDeps(
      baseSubmitDeps({ findExistingReview: async () => ({ id: REVIEW_ID }) }),
      USER_ID,
      { tenantId: TENANT_A, appointmentId: APPOINTMENT_ID, rating: 4, comment: null },
    );
    assert.equal(precheckDuplicate.ok, false);
    if (!precheckDuplicate.ok) assert.equal(precheckDuplicate.code, "CONFLICT");

    const dbUniqueDuplicate = await submitCustomerReviewWithDeps(
      baseSubmitDeps({
        insertReview: async () => {
          throw { code: "23505", message: "duplicate key value violates unique constraint reviews_one_per_appointment_key" };
        },
      }),
      USER_ID,
      { tenantId: TENANT_A, appointmentId: APPOINTMENT_ID, rating: 4, comment: null },
    );
    assert.equal(dbUniqueDuplicate.ok, false);
    if (!dbUniqueDuplicate.ok) assert.equal(dbUniqueDuplicate.code, "CONFLICT");
  });

  it("enforces owner/admin role and tenant isolation on moderation and replies", async () => {
    const staffList = await listMerchantReviewsWithDeps(
      { listTenantReviews: async () => [makeJoinRow()] },
      { userId: USER_ID, tenantId: TENANT_A, role: "staff" },
      { tenantId: TENANT_A, status: "all" },
    );
    assert.equal(staffList.ok, false);
    if (!staffList.ok) assert.equal(staffList.code, "FORBIDDEN");

    const ownerList = await listMerchantReviewsWithDeps(
      { listTenantReviews: async () => [makeJoinRow({ rating: 4 }), makeJoinRow({ id: "88888888-8888-4888-8888-888888888888", rating: 5 })] },
      { userId: USER_ID, tenantId: TENANT_A, role: "owner" },
      { tenantId: TENANT_A, status: "all" },
    );
    assert.equal(ownerList.ok, true);
    if (ownerList.ok) {
      assert.equal(ownerList.value.reviews.length, 2);
      assert.equal(ownerList.value.summary.averageRating, 4.5);
    }

    const crossTenantMod = await moderateMerchantReviewWithDeps(
      {
        findTenantReviewById: async () => ({
          id: REVIEW_ID,
          tenant_id: TENANT_B,
          status: "pending",
          published_at: null,
          tenant_slug: "other-salon",
        }),
        updateModerationStatus: async () => null,
      },
      { userId: USER_ID, tenantId: TENANT_A, role: "admin" },
      { tenantId: TENANT_A, reviewId: REVIEW_ID, status: "published" },
    );
    assert.equal(crossTenantMod.ok, false);
    if (!crossTenantMod.ok) assert.equal(crossTenantMod.code, "NOT_FOUND");

    let recordedPublishedAt: string | null = null;
    const publishResult = await moderateMerchantReviewWithDeps(
      {
        now: () => "2026-12-08T18:00:00.000Z",
        findTenantReviewById: async () => ({
          id: REVIEW_ID,
          tenant_id: TENANT_A,
          status: "pending",
          published_at: null,
          tenant_slug: "bella-vita",
        }),
        updateModerationStatus: async (_tenantId, _reviewId, status, publishedAt) => {
          recordedPublishedAt = publishedAt;
          return { id: REVIEW_ID, status, published_at: publishedAt };
        },
      },
      { userId: USER_ID, tenantId: TENANT_A, role: "owner" },
      { tenantId: TENANT_A, reviewId: REVIEW_ID, status: "published" },
    );
    assert.equal(publishResult.ok, true);
    assert.equal(recordedPublishedAt, "2026-12-08T18:00:00.000Z");

    let clearedReplyArgs: { reply: string | null; repliedAt: string | null; repliedBy: string | null } | null = null;
    const clearReply = await replyToMerchantReviewWithDeps(
      {
        now: () => "2026-12-08T18:05:00.000Z",
        findTenantReviewById: async () => ({
          id: REVIEW_ID,
          tenant_id: TENANT_A,
          status: "published",
          published_at: "2026-12-08T18:00:00.000Z",
          tenant_slug: "bella-vita",
        }),
        updateMerchantReply: async (_tenantId, _reviewId, reply, repliedAt, repliedBy) => {
          clearedReplyArgs = { reply, repliedAt, repliedBy };
          return { id: REVIEW_ID, merchant_reply: reply, replied_at: repliedAt };
        },
      },
      { userId: USER_ID, tenantId: TENANT_A, role: "admin" },
      { tenantId: TENANT_A, reviewId: REVIEW_ID, reply: null },
    );
    assert.equal(clearReply.ok, true);
    assert.deepEqual(clearedReplyArgs, { reply: null, repliedAt: null, repliedBy: null });
  });
});
