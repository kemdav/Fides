"use client";

import { createContext, useContext, useMemo, useSyncExternalStore } from "react";
import type { JSX, ReactNode } from "react";
import { initialReviews, reviewLimit, reviewListSchema, reviewsWorkspace } from "./review-data";
import type { Review, ReviewRating, ReviewStatus, ReviewVisit } from "./review-data";

const storageKey = `fides:${reviewsWorkspace}:demo-reviews`;
const changeEvent = `${storageKey}:change`;
let memorySnapshot: string | undefined;

function getSnapshot(): string {
  if (memorySnapshot !== undefined) return memorySnapshot;
  try {
    return window.localStorage.getItem(storageKey) ?? "";
  } catch {
    return "";
  }
}

function subscribe(listener: () => void): () => void {
  function onStorage(event: StorageEvent): void {
    if (event.key === storageKey || event.key === null) listener();
  }
  window.addEventListener("storage", onStorage);
  window.addEventListener(changeEvent, listener);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(changeEvent, listener);
  };
}

function readReviews(snapshot: string): readonly Review[] {
  if (!snapshot) return initialReviews;
  try {
    const parsed = reviewListSchema.safeParse(JSON.parse(snapshot));
    return parsed.success ? parsed.data : initialReviews;
  } catch {
    return initialReviews;
  }
}

function writeReviews(reviews: readonly Review[]): void {
  const snapshot = JSON.stringify(reviews);
  try {
    window.localStorage.setItem(storageKey, snapshot);
    memorySnapshot = undefined;
  } catch {
    memorySnapshot = snapshot;
  }
  window.dispatchEvent(new Event(changeEvent));
}

function submitReview(visit: ReviewVisit, customer: string, rating: ReviewRating, comment: string): boolean {
  const reviews = readReviews(getSnapshot());
  if (reviews.some((review) => review.appointmentId === visit.appointmentId)) return false;
  const review: Review = {
    ...visit, customer, rating, comment: comment.trim().slice(0, reviewLimit),
    status: "pending", reviewedAt: new Date().toISOString(),
  };
  writeReviews([review, ...reviews]);
  return true;
}

function updateReview(appointmentId: string, patch: Pick<Review, "status"> | Pick<Review, "reply">): void {
  const reviews = readReviews(getSnapshot());
  writeReviews(reviews.map((review) => review.appointmentId === appointmentId ? { ...review, ...patch } : review));
}

function setReviewStatus(appointmentId: string, status: ReviewStatus): void {
  updateReview(appointmentId, { status });
}

function saveReply(appointmentId: string, reply: string): void {
  const text = reply.trim().slice(0, reviewLimit);
  if (text) updateReview(appointmentId, { reply: text });
}

type ReviewsContextValue = {
  reviews: readonly Review[];
  submitReview: typeof submitReview;
  setReviewStatus: typeof setReviewStatus;
  saveReply: typeof saveReply;
};

const ReviewsContext = createContext<ReviewsContextValue | null>(null);

export function useReviews(): ReviewsContextValue | null {
  return useContext(ReviewsContext);
}

export function ReviewsProvider({ children }: { children: ReactNode }): JSX.Element {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, () => "");
  const value = useMemo(() => ({ reviews: readReviews(snapshot), submitReview, setReviewStatus, saveReply }), [snapshot]);
  return <ReviewsContext.Provider value={value}>{children}</ReviewsContext.Provider>;
}
