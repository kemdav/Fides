import { z } from "zod";
import type { ReviewDisplay } from "@/lib/validations/review-display";
import { MANILA_TIMEZONE } from "@/lib/date-utils";

export const reviewsWorkspace = "bella-vita";
export const reviewLimit = 400;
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
  comment: z.string().max(reviewLimit),
  status: z.enum(reviewStatuses),
  reviewedAt: z.iso.datetime({ offset: true }),
  reply: z.string().max(reviewLimit).optional(),
});

export type ReviewVisit = z.infer<typeof reviewVisitSchema>;
export type Review = z.infer<typeof reviewSchema>;
export type ReviewStatus = Review["status"];
export type ReviewRating = Review["rating"];

export const reviewStatusLabels: Record<ReviewStatus, string> = {
  pending: "Pending", approved: "Approved", hidden: "Hidden",
};

export const reviewListSchema = z.array(reviewSchema);

type Fixture = Pick<Review, "customer" | "service" | "specialist" | "rating" | "comment" | "reply"> & {
  date: string;
  status?: ReviewStatus;
};

const fixtures: readonly Fixture[] = [
  { date: "2026-11-28", customer: "Lara Mendoza", service: "Hydrating Facial", specialist: "Ana Santos", rating: 5,
    comment: "Ana talked me through each step and adjusted the products when I mentioned my skin was sensitive. I left feeling very well cared for.",
    reply: "Thank you, Lara. We’re glad Ana could tailor the facial to your skin." },
  { date: "2026-11-26", customer: "Camille Reyes", service: "Wellness Massage", specialist: "Mika Reyes", rating: 5,
    comment: "Mika checked the pressure throughout and spent extra time on my shoulders. Booking and check-in were both quick.",
    reply: "Thanks for visiting, Camille. We’ll share your kind words with Mika." },
  { date: "2026-11-24", customer: "Nina Bautista", service: "Scalp and Hair Treatment", specialist: "Jessa Cruz", rating: 5,
    comment: "My scalp felt much better after the treatment. Jessa also showed me how to adjust my routine at home." },
  { date: "2026-11-22", customer: "Inez Cruz", service: "Wellness Massage", specialist: "Mika Reyes", rating: 5,
    comment: "The studio was quiet and the appointment started right on time. I’d book with Mika again." },
  { date: "2026-11-20", customer: "Sofia Garcia", service: "Hydrating Facial", specialist: "Ana Santos", rating: 4,
    comment: "The facial was excellent. I waited a little past my booking time, but the team kept me updated.",
    reply: "Thank you for your patience, Sofia. We’re working on keeping changeovers on schedule." },
  { date: "2026-11-18", customer: "Mara Villanueva", service: "Scalp and Hair Treatment", specialist: "Jessa Cruz", rating: 5,
    comment: "Jessa explained what each product was for. My hair still felt soft after washing it at home." },
  { date: "2026-11-16", customer: "Alessandra Ramos", service: "Wellness Massage", specialist: "Mika Reyes", rating: 5,
    comment: "I mentioned a stiff shoulder before the session and Mika adjusted the massage around it." },
  { date: "2026-11-14", customer: "Jia Lim", service: "Hydrating Facial", specialist: "Ana Santos", rating: 5,
    comment: "The whole visit felt relaxed. Ana gave me a simple aftercare routine that was easy to follow." },
  { date: "2026-11-29", customer: "Elena Reyes", service: "Hydrating Facial", specialist: "Ana Santos", rating: 5, status: "pending",
    comment: "The appointment took exactly the time I was quoted and my skin felt comfortable afterwards." },
  { date: "2026-11-12", customer: "Maya Dizon", service: "Wellness Massage", specialist: "Mika Reyes", rating: 5, status: "hidden",
    comment: "A relaxing visit with helpful staff." },
];

export const initialReviews: readonly Review[] = fixtures.map(({ date, status = "approved", ...review }, index) => ({
  ...review,
  appointmentId: `demo-review-${index + 1}`,
  startsAt: `${date}T13:00:00+08:00`,
  reviewedAt: `${date}T17:00:00+08:00`,
  status,
}));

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
