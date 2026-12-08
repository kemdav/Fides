"use client";

import type { JSX } from "react";
import type { ReviewRatingSummary } from "@/features/reviews/schema";
import { Surface } from "@/components/admin/primitives";
import { averageReviewRating, formatReviewDate, getDisplayedReviews, reviewRatings } from "@/components/reviews/review-data";
import type { Review } from "@/components/reviews/review-data";
import { ReviewReply, ReviewStars } from "@/components/reviews/review-presentation";
import { useReviews } from "@/components/reviews/reviews-context";
import { EmptyState } from "@/components/ui/empty-state";
import { defaultReviewDisplay } from "@/lib/validations/review-display";
import type { ReviewDisplay } from "@/lib/validations/review-display";
import { getInitials } from "@/lib/utils";
import { useScrollAnimation, useStaggeredAnimation } from "@/lib/hooks/use-scroll-animation";

export function StorefrontReviews({
  businessName,
  display = defaultReviewDisplay,
  preview = false,
  initialReviews,
  summary,
}: {
  businessName: string;
  display?: ReviewDisplay;
  preview?: boolean;
  initialReviews?: readonly Review[];
  summary?: ReviewRatingSummary;
}): JSX.Element | null {
  const store = useReviews();
  const { ref, isVisible } = useScrollAnimation({ threshold: 0.1, triggerOnce: false });

  if (!display.visible) return null;

  const sourceReviews = initialReviews ?? store?.reviews;
  if (!sourceReviews) return null;

  const approved = sourceReviews.filter(({ status }) => status === "approved");
  const reviews = getDisplayedReviews(approved, display);
  const totalCount = summary ? summary.totalCount : approved.length;
  const average = summary ? summary.averageRating : averageReviewRating(approved);
  const compactSelection = preview && display.selection === "selected";

  return (
    <section 
      ref={ref}
      id="reviews" 
      aria-labelledby="storefront-reviews-title" 
      className="bg-powder"
      style={{
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? "translateY(0)" : "translateY(30px)",
        transition: "opacity 0.8s ease-out, transform 0.8s ease-out",
      }}
    >
      <div className={`mx-auto flex max-w-[1440px] flex-col px-5 sm:px-8 lg:px-[90px] ${compactSelection ? "gap-3 py-6 sm:py-8" : "gap-6 py-10 md:py-14 lg:py-20"}`}>
        <h2 id="storefront-reviews-title" className="font-display text-3xl leading-[1.1] text-ink sm:text-[32px]">Customer Reviews</h2>
        <Surface aria-label="Rating summary" className="grid items-center gap-5 rounded-2xl border border-hairline sm:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] sm:gap-8">
          <div className="flex flex-col items-center gap-2 text-center sm:border-r sm:border-hairline sm:py-3">
            <span className="font-display text-5xl leading-none text-ink tabular-nums">{totalCount ? average.toFixed(1) : "—"}</span>
            <ReviewStars rating={average} className="text-2xl" />
            <p className="text-sm text-muted">{totalCount} approved {totalCount === 1 ? "review" : "reviews"}</p>
          </div>
          <ul aria-label="Rating distribution" className="grid gap-2.5">
            {[...reviewRatings].reverse().map((rating) => {
              const count = summary ? summary.breakdown[rating] : approved.filter((review) => review.rating === rating).length;
              return (
                <li key={rating} className="grid grid-cols-[2.5rem_minmax(0,1fr)_2rem] items-center gap-2 text-sm tabular-nums">
                  <span className="font-semibold text-body">{rating} <span className="text-burnt" aria-hidden="true">★</span><span className="sr-only"> stars</span></span>
                  <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-brand-tint">
                    <div className="h-full rounded-full bg-burnt" style={{ width: `${totalCount ? count / totalCount * 100 : 0}%` }} />
                  </div>
                  <span className="text-right text-muted">{count}</span>
                </li>
              );
            })}
          </ul>
        </Surface>

        {reviews.length ? (
          <ul aria-label="Approved reviews" className={`grid gap-4 ${display.layout === "grid" ? "md:grid-cols-2" : ""}`}>
            {reviews.map((review, index) => (
              <PublicReviewCard 
                key={review.appointmentId} 
                review={review} 
                businessName={businessName}
                index={index}
              />
            ))}
          </ul>
        ) : compactSelection ? (
          <p className="rounded-lg border border-dashed border-outline px-3 py-2 text-sm text-muted">
            Select an approved review to preview it here.
          </p>
        ) : (
          <Surface className="rounded-xl border border-hairline">
            <EmptyState title="No reviews to display" description="Check back for more customer reviews." />
          </Surface>
        )}
      </div>
    </section>
  );
}

function PublicReviewCard({ review, businessName, index }: { review: Review; businessName: string; index: number }): JSX.Element {
  const { ref, isVisible, delay } = useStaggeredAnimation(index, { threshold: 0.3, triggerOnce: false });

  return (
    <li 
      ref={ref as React.RefObject<HTMLLIElement>}
      className="min-w-0"
      style={{
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? "translateY(0) scale(1)" : "translateY(20px) scale(0.95)",
        transition: `opacity 0.6s ease-out ${delay}ms, transform 0.6s ease-out ${delay}ms`,
      }}
    >
      <Surface className="h-full space-y-3 rounded-xl border border-hairline transition-all duration-300 hover:shadow-lg hover:border-burnt/20">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-tint text-sm font-semibold text-burnt">
              {getInitials(review.customer)}
            </span>
            <div className="min-w-0">
              <h3 className="wrap-anywhere font-semibold">{review.customer}</h3>
              <time dateTime={review.reviewedAt} className="block text-xs text-muted">{formatReviewDate(review.reviewedAt)}</time>
            </div>
          </div>
        </div>
        <ReviewStars rating={review.rating} className="text-lg" />
        {review.comment && <p className="whitespace-pre-wrap wrap-anywhere text-sm leading-6 text-body">{review.comment}</p>}
        {review.reply && <ReviewReply businessName={businessName} comment={review.reply} />}
      </Surface>
    </li>
  );
}
