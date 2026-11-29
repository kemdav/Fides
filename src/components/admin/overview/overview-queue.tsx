"use client";

import type { ReviewQueueData } from "@/features/verification/model";
import { ReviewQueue } from "../review-queue";

export function OverviewQueue({ data }: { data: ReviewQueueData }) {
  return (
    <ReviewQueue
      title="Verification queue"
      items={data.items}
      now={data.now}
      hrefFor={(id) => `/admin/verification?submission=${id}`}
    />
  );
}
