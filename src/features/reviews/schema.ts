import { z } from "zod";

export const REVIEW_COMMENT_MAX_LENGTH = 1000;
export const MERCHANT_REPLY_MAX_LENGTH = 1000;
export const REVIEW_RATINGS = [1, 2, 3, 4, 5] as const;
export const REVIEW_STATUSES = ["pending", "published", "hidden"] as const;

export type ReviewRating = (typeof REVIEW_RATINGS)[number];
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];
export type ReviewRatingBreakdown = Record<ReviewRating, number>;

export const submitReviewInputSchema = z.object({
  tenantId: z.string().uuid(),
  appointmentId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  comment: z
    .string()
    .trim()
    .max(REVIEW_COMMENT_MAX_LENGTH)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null)),
});

export const listMerchantReviewsInputSchema = z.object({
  tenantId: z.string().uuid(),
  status: z.enum(["all", "pending", "published", "hidden"]).default("all"),
  rating: z.number().int().min(1).max(5).optional(),
  search: z
    .string()
    .trim()
    .max(120)
    .transform((value) => (value.length > 0 ? value : undefined))
    .optional(),
});

export const moderateReviewInputSchema = z.object({
  tenantId: z.string().uuid(),
  reviewId: z.string().uuid(),
  status: z.enum(["published", "hidden"]),
});

export const replyToReviewInputSchema = z.object({
  tenantId: z.string().uuid(),
  reviewId: z.string().uuid(),
  reply: z
    .string()
    .trim()
    .max(MERCHANT_REPLY_MAX_LENGTH)
    .nullable()
    .transform((value) => (value && value.length > 0 ? value : null)),
});

export type SubmitReviewInput = z.infer<typeof submitReviewInputSchema>;
export type ListMerchantReviewsInput = z.infer<typeof listMerchantReviewsInputSchema>;
export type ModerateReviewInput = z.infer<typeof moderateReviewInputSchema>;
export type ReplyToReviewInput = z.infer<typeof replyToReviewInputSchema>;

export type ReviewRatingSummary = {
  averageRating: number;
  totalCount: number;
  breakdown: ReviewRatingBreakdown;
};

export type PublicReviewView = {
  id: string;
  appointmentId: string | null;
  customerName: string;
  rating: ReviewRating;
  comment: string | null;
  merchantReply: string | null;
  repliedAt: string | null;
  publishedAt: string;
  createdAt: string;
  serviceName: string | null;
  staffName: string | null;
  appointmentStartsAt: string | null;
};

export type MerchantReviewView = {
  id: string;
  appointmentId: string | null;
  customerId: string;
  customerName: string;
  staffId: string | null;
  staffName: string | null;
  serviceName: string | null;
  appointmentStartsAt: string | null;
  rating: ReviewRating;
  comment: string | null;
  status: ReviewStatus;
  publishedAt: string | null;
  merchantReply: string | null;
  repliedAt: string | null;
  repliedBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type StorefrontReviewsData = {
  reviews: PublicReviewView[];
  summary: ReviewRatingSummary;
};
