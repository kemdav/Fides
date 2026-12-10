import type { Review } from "../../components/reviews/review-data.ts";
import type {
  MerchantReviewView,
  PublicReviewView,
  ReviewRating,
  ReviewRatingBreakdown,
  ReviewRatingSummary,
  ReviewStatus,
} from "./schema.ts";

export type DbReviewJoinRow = {
  id: string;
  tenant_id: string;
  customer_id: string;
  appointment_id: string | null;
  staff_id: string | null;
  rating: number;
  comment: string | null;
  status: ReviewStatus;
  published_at: string | null;
  merchant_reply: string | null;
  replied_at: string | null;
  replied_by: string | null;
  created_at: string;
  updated_at: string;
  customer_full_name: string | null;
  staff_full_name: string | null;
  service_name: string | null;
  appointment_starts_at: string | null;
};

export function toReviewRating(value: number): ReviewRating {
  if (value <= 1) return 1;
  if (value === 2) return 2;
  if (value === 3) return 3;
  if (value === 4) return 4;
  return 5;
}

/**
 * Formats a customer name for public storefront display without exposing full surnames
 * (e.g. "Lara Mendoza" -> "Lara M.", "Cher" -> "Cher", blank -> "Verified Customer").
 */
export function toSafeCustomerDisplayName(fullName: string | null | undefined): string {
  const normalized = (fullName ?? "").trim().replace(/\s+/g, " ");
  if (!normalized) return "Verified Customer";
  const parts = normalized.split(" ");
  if (parts.length === 1) return parts[0] ?? "Verified Customer";
  const firstName = parts[0] ?? "";
  const lastPart = parts[parts.length - 1] ?? "";
  const lastInitial = lastPart.charAt(0).toUpperCase();
  return lastInitial ? `${firstName} ${lastInitial}.` : firstName;
}

export function calculateReviewRatingSummary(ratings: readonly number[]): ReviewRatingSummary {
  const breakdown: ReviewRatingBreakdown = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let sum = 0;
  let totalCount = 0;

  for (const rawRating of ratings) {
    if (!Number.isInteger(rawRating) || rawRating < 1 || rawRating > 5) continue;
    const rating = toReviewRating(rawRating);
    breakdown[rating] += 1;
    sum += rating;
    totalCount += 1;
  }

  const averageRating = totalCount > 0 ? Math.round((sum / totalCount) * 100) / 100 : 0;

  return {
    averageRating,
    totalCount,
    breakdown,
  };
}

export function mapDbReviewToPublicView(row: DbReviewJoinRow): PublicReviewView {
  return {
    id: row.id,
    appointmentId: row.appointment_id,
    customerName: toSafeCustomerDisplayName(row.customer_full_name),
    rating: toReviewRating(row.rating),
    comment: row.comment,
    merchantReply: row.merchant_reply,
    repliedAt: row.replied_at,
    publishedAt: row.published_at ?? row.created_at,
    createdAt: row.created_at,
    serviceName: row.service_name,
    staffName: row.staff_full_name,
    appointmentStartsAt: row.appointment_starts_at,
  };
}

export function mapDbReviewToMerchantView(row: DbReviewJoinRow): MerchantReviewView {
  const normalizedCustomer = (row.customer_full_name ?? "").trim();
  return {
    id: row.id,
    appointmentId: row.appointment_id,
    customerId: row.customer_id,
    customerName: normalizedCustomer || "Verified Customer",
    staffId: row.staff_id,
    staffName: row.staff_full_name,
    serviceName: row.service_name,
    appointmentStartsAt: row.appointment_starts_at,
    rating: toReviewRating(row.rating),
    comment: row.comment,
    status: row.status,
    publishedAt: row.published_at,
    merchantReply: row.merchant_reply,
    repliedAt: row.replied_at,
    repliedBy: row.replied_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapDbReviewStatusToUiStatus(status: ReviewStatus): Review["status"] {
  switch (status) {
    case "pending":
      return "pending";
    case "published":
      return "approved";
    case "hidden":
      return "hidden";
  }
}

export function toStorefrontReviewItem(view: PublicReviewView): Review {
  return {
    appointmentId: view.appointmentId ?? view.id,
    service: view.serviceName ?? "Appointment",
    specialist: view.staffName ?? "Team Member",
    startsAt: view.appointmentStartsAt ?? view.publishedAt,
    customer: view.customerName,
    rating: view.rating,
    comment: view.comment ?? "",
    status: "approved",
    reviewedAt: view.publishedAt,
    ...(view.merchantReply ? { reply: view.merchantReply } : {}),
  };
}
