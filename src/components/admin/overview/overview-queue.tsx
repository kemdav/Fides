"use client";

import type { ReviewPage } from "@/features/verification/model";
import { ReviewQueue, useReviewQueue } from "../review-queue";

export function OverviewQueue({ initial }: { initial: ReviewPage }) {
  const queue = useReviewQueue(initial);
  return <ReviewQueue title="Verification queue" queue={queue} hrefFor={(id) => `/admin/verification?submission=${id}`} />;
}
