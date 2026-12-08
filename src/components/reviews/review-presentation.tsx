import type { JSX } from "react";
import { cn } from "@/lib/utils";
import { reviewRatings } from "./review-data";
import type { ReviewRating } from "./review-data";

export const reviewSentiments: Record<ReviewRating, string> = {
  1: "Poor", 2: "Fair", 3: "Good", 4: "Great", 5: "Loved it",
};

export function ReviewStars({ rating, className }: { rating: number; className?: string }): JSX.Element {
  return (
    <span role="img" aria-label={`${rating.toFixed(1)} out of 5 stars`} className={cn("inline-flex gap-0.5 whitespace-nowrap leading-none", className)}>
      {reviewRatings.map((value) => (
        <span key={value} aria-hidden="true" className={value <= Math.round(rating) ? "text-burnt" : "text-glyph"}>
          {value <= Math.round(rating) ? "★" : "☆"}
        </span>
      ))}
    </span>
  );
}

export function ReviewReply({ businessName, comment }: { businessName: string; comment: string }): JSX.Element {
  return (
    <div className="space-y-1 rounded-lg border-l-2 border-burnt/30 bg-brand-tint/40 px-4 py-3 text-sm">
      <p className="font-semibold text-burnt">Response from {businessName}</p>
      <p className="whitespace-pre-wrap wrap-anywhere leading-6 text-body">{comment}</p>
    </div>
  );
}
