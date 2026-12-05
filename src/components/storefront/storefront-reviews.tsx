"use client";

import type { JSX } from "react";
import { Icon } from "@/components/admin/icon";
import { Surface } from "@/components/admin/primitives";
import { averageReviewRating, formatReviewDate, reviewRatings } from "@/components/reviews/review-data";
import type { Review } from "@/components/reviews/review-data";
import { ReviewReply, ReviewStars } from "@/components/reviews/review-presentation";
import { useReviews } from "@/components/reviews/reviews-context";
import { EmptyState } from "@/components/ui/empty-state";
import { getInitials } from "@/lib/utils";

export function StorefrontReviews({ businessName }: { businessName: string }): JSX.Element | null {
  const store = useReviews();
  if (!store) return null;

  const reviews = store.reviews.filter(({ status }) => status === "approved")
    .sort((a, b) => Date.parse(b.reviewedAt) - Date.parse(a.reviewedAt));
  const average = averageReviewRating(reviews);

  return (
    <section id="reviews" aria-labelledby="storefront-reviews-title" className="bg-powder">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-6 px-5 py-10 sm:px-8 md:py-14 lg:px-[90px] lg:py-20">
        <h2 id="storefront-reviews-title" className="font-display text-3xl leading-[1.1] text-ink sm:text-[32px]">Customer Reviews</h2>
        <Surface aria-label="Rating summary" className="grid items-center gap-5 rounded-2xl border border-hairline sm:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] sm:gap-8">
          <div className="flex flex-col items-center gap-2 text-center sm:border-r sm:border-hairline sm:py-3">
            <span className="font-display text-5xl leading-none text-ink tabular-nums">{reviews.length ? average.toFixed(1) : "—"}</span>
            <ReviewStars rating={average} className="text-2xl" />
            <p className="text-sm text-muted">{reviews.length} approved {reviews.length === 1 ? "review" : "reviews"}</p>
          </div>
          <ul aria-label="Rating distribution" className="grid gap-2.5">
            {[...reviewRatings].reverse().map((rating) => {
              const count = reviews.filter((review) => review.rating === rating).length;
              return (
                <li key={rating} className="grid grid-cols-[2.5rem_minmax(0,1fr)_2rem] items-center gap-2 text-sm tabular-nums">
                  <span className="font-semibold text-body">{rating} <span className="text-burnt" aria-hidden="true">★</span><span className="sr-only"> stars</span></span>
                  <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-brand-tint">
                    <div className="h-full rounded-full bg-burnt" style={{ width: `${reviews.length ? count / reviews.length * 100 : 0}%` }} />
                  </div>
                  <span className="text-right text-muted">{count}</span>
                </li>
              );
            })}
          </ul>
        </Surface>

        {reviews.length ? (
          <ul aria-label="Approved reviews" className="grid gap-4 md:grid-cols-2">
            {reviews.map((review) => <li key={review.appointmentId} className="min-w-0"><PublicReviewCard review={review} businessName={businessName} /></li>)}
          </ul>
        ) : (
          <Surface className="rounded-xl border border-hairline">
            <EmptyState title="No public reviews yet" description="Approved customer reviews will appear here." />
          </Surface>
        )}
      </div>
    </section>
  );
}

function PublicReviewCard({ review, businessName }: { review: Review; businessName: string }): JSX.Element {
  return (
    <Surface className="h-full space-y-3 rounded-xl border border-hairline">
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
        <span className="inline-flex items-center gap-1 rounded-full bg-brand-tint px-2 py-1 text-xs font-semibold text-burnt">
          <Icon name="verified" className="size-4" />Verified visit
        </span>
      </div>
      <ReviewStars rating={review.rating} className="text-lg" />
      {review.comment && <p className="whitespace-pre-wrap wrap-anywhere text-sm leading-6 text-body">{review.comment}</p>}
      {review.reply && <ReviewReply businessName={businessName} comment={review.reply} />}
    </Surface>
  );
}
