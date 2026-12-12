import { z } from "zod";
import type { ReviewDisplay } from "@/lib/validations/review-display";
import { MANILA_TIMEZONE } from "@/lib/date-utils";

export const reviewRatings = [1, 2, 3, 4, 5] as const;
export const reviewStatuses = ["pending", "approved", "hidden"] as const;

const reviewVisitSchema = z.object({
  appointmentId: z.string().min(1),
  service: z.string().min(1),
  specialist: z.string().min(1),
  startsAt: z.iso.datetime({ offset: true }),
});

const reviewSchema = reviewVisitSchema.extend({
  customer: z.string().min(1),
  rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  comment: z.string(),
  status: z.enum(reviewStatuses),
  reviewedAt: z.iso.datetime({ offset: true }),
  reply: z.string().optional(),
});

export type ReviewVisit = z.infer<typeof reviewVisitSchema>;
export type Review = z.infer<typeof reviewSchema>;
export type ReviewStatus = Review["status"];
export type ReviewRating = Review["rating"];

export const reviewListSchema = z.array(reviewSchema);

const dateFormat = new Intl.DateTimeFormat("en-PH", {
  timeZone: MANILA_TIMEZONE, day: "numeric", month: "short", year: "numeric",
});

export function formatReviewDate(value: string): string {
  return dateFormat.format(new Date(value));
}

export function averageReviewRating(reviews: readonly Review[]): number {
  return reviews.length ? reviews.reduce((total, { rating }) => total + rating, 0) / reviews.length : 0;
}

export function getDisplayedReviews(approved: readonly Review[], display: ReviewDisplay): Review[] {
  const byId = new Map(approved.map((review) => [review.appointmentId, review]));
  const selected = display.selection === "selected"
    ? [...new Set(display.reviewIds)].flatMap((id) => {
        const review = byId.get(id);
        return review ? [review] : [];
      })
    : [...approved];

  if (display.selection === "selected" && display.sort === "manual") return selected;

  return selected.sort((a, b) => {
    const newestFirst = Date.parse(b.reviewedAt) - Date.parse(a.reviewedAt);
    switch (display.sort) {
      case "oldest": return -newestFirst;
      case "highest": return b.rating - a.rating || newestFirst;
      case "lowest": return a.rating - b.rating || newestFirst;
      case "manual":
      case "newest": return newestFirst;
    }
  });
}
