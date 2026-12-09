"use client";

import { createContext, useContext, useEffect, useId, useState, useSyncExternalStore } from "react";
import type { FormEvent, JSX, ReactNode } from "react";
import { Icon } from "@/components/admin/icon";
import { formatReviewDate, reviewLimit, reviewRatings, reviewsWorkspace } from "@/components/reviews/review-data";
import type { ReviewRating, ReviewVisit } from "@/components/reviews/review-data";
import { reviewSentiments } from "@/components/reviews/review-presentation";
import { useReviews } from "@/components/reviews/reviews-context";
import { Button } from "@/components/ui/button";
import { DashboardModal, DashboardModalBody, DashboardModalFooter, DashboardModalHeader } from "@/components/ui/dashboard-modal";
import { inputClasses } from "@/components/ui/input";
import { ToastRegion } from "@/components/ui/toast-region";
import type { ToastMessage } from "@/components/ui/toast-region";
import { cn } from "@/lib/utils";
import { createPreviewBookings } from "./appointments/customer-preview-data";
import { toReviewVisit } from "./appointments/customer-review-visit";
import { previewCustomer } from "./customer-preview-data";

type ReviewRequest = { visit: ReviewVisit; rating?: ReviewRating };
const CustomerReviewContext = createContext<((visit: ReviewVisit, rating?: ReviewRating) => void) | null>(null);
const dismissEvent = `fides:${reviewsWorkspace}:review-nudge-dismissed`;
const dismissKey = (visitId: string): string => `${dismissEvent}:${visitId}`;
const dismissedInMemory = new Set<string>();

/** the x remembers the visit in this browser, so the card stays on every page and after a reload until then */
function isNudgeDismissed(visitId: string): boolean {
  try {
    return dismissedInMemory.has(visitId) || window.localStorage.getItem(dismissKey(visitId)) === "true";
  } catch {
    return dismissedInMemory.has(visitId);
  }
}

function subscribeToNudge(listener: () => void): () => void {
  window.addEventListener(dismissEvent, listener);
  return () => window.removeEventListener(dismissEvent, listener);
}

function dismissNudge(visitId: string): void {
  dismissedInMemory.add(visitId);
  try {
    window.localStorage.setItem(dismissKey(visitId), "true");
  } catch {
    // keep the dismissal during this session when storage is unavailable
  }
  window.dispatchEvent(new Event(dismissEvent));
}

function RatingButtons({ rating, onChoose, variant = "modal" }: {
  rating: ReviewRating | null;
  onChoose: (rating: ReviewRating) => void;
  variant?: "modal" | "reminder";
}): JSX.Element {
  const [hovered, setHovered] = useState<ReviewRating | null>(null);
  const shownRating = hovered ?? rating;
  const reminder = variant === "reminder";

  return (
    <div className={cn("flex", reminder ? "flex-col gap-1" : "flex-wrap items-center gap-x-3")}>
      <div role="group" aria-label="Star rating" className={reminder ? "grid w-full max-w-64 grid-cols-5 gap-1" : "flex flex-wrap gap-0.5"}
        onPointerLeave={() => setHovered(null)}>
        {reviewRatings.map((value) => {
          const filled = value <= (shownRating ?? 0);
          return (
            <Button key={value} variant="ghost" size="xs" className={cn(reminder
              ? "group h-12! min-w-0 rounded-xl p-1.5! hover:bg-white/70"
              : "size-11 p-0! text-[26px]! leading-none! hover:bg-brand-tint",
              filled ? "text-burnt!" : "text-glyph!")}
              aria-label={`${value} ${value === 1 ? "star" : "stars"} · ${reviewSentiments[value]}`} aria-pressed={rating === value}
              onPointerEnter={(event) => { if (event.pointerType !== "touch") setHovered(value); }} onClick={() => onChoose(value)}>
              <span aria-hidden="true" className={reminder
                ? "grid size-6 place-items-center text-2xl leading-none motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:scale-110 motion-safe:group-active:scale-95"
                : undefined}>{filled ? "★" : "☆"}</span>
            </Button>
          );
        })}
      </div>
      <span className={cn("text-sm font-semibold text-burnt", reminder && "min-h-5 pl-1.5 leading-5")}>
        {shownRating ? reviewSentiments[shownRating] : reminder ? null : "Select a rating"}
      </span>
    </div>
  );
}

function LeaveReviewDialog({ request, businessName, onClose, onSubmit }: {
  request: ReviewRequest;
  businessName: string;
  onClose: () => void;
  onSubmit: (rating: ReviewRating, comment: string) => void;
}): JSX.Element {
  const titleId = useId();
  const commentId = useId();
  const [rating, setRating] = useState<ReviewRating | null>(request.rating ?? null);
  const [comment, setComment] = useState("");
  const { visit } = request;

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (rating) onSubmit(rating, comment);
  }

  return (
    <DashboardModal open onClose={onClose} labelledBy={titleId} onSubmit={submit} className="max-w-lg!">
      <DashboardModalHeader titleId={titleId} title="Leave a Review" description={`Share your experience at ${businessName}`} onClose={onClose} />
      <DashboardModalBody>
        <div className="flex items-center gap-3 rounded-xl border border-burnt/15 bg-brand-tint/50 px-3 py-2.5 text-sm">
          <Icon name="calendar" className="size-5 shrink-0 text-burnt" />
          <div className="min-w-0">
            <p className="wrap-anywhere font-semibold">{visit.service}</p>
            <p className="wrap-anywhere text-muted">{visit.specialist} · <time dateTime={visit.startsAt}>{formatReviewDate(visit.startsAt)}</time></p>
          </div>
        </div>
        <div>
          <p className="text-sm font-semibold">How was your visit?</p>
          <div className="mt-1"><RatingButtons rating={rating} onChoose={setRating} /></div>
        </div>
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-x-2 text-sm">
            <label className="font-semibold" htmlFor={commentId}>Written review <span className="font-normal text-muted">(optional)</span></label>
            <span id={`${commentId}-count`} className="text-xs text-muted tabular-nums">{comment.length}/{reviewLimit}</span>
          </div>
          <textarea id={commentId} aria-describedby={`${commentId}-count`} value={comment} maxLength={reviewLimit}
            onChange={(event) => setComment(event.target.value)} placeholder="What stood out about your visit?"
            className={cn(inputClasses(false, true), "min-h-28 font-normal")} />
        </div>
      </DashboardModalBody>
      <DashboardModalFooter>
        <Button variant="secondary" size="dialog" onClick={onClose}>Cancel</Button>
        <Button variant="brand" size="dialog" type="submit" disabled={rating === null}>Submit Review</Button>
      </DashboardModalFooter>
    </DashboardModal>
  );
}

export function CustomerReviewExperience({ children, referenceDay, businessName, suppressNudge }: {
  children: ReactNode;
  referenceDay: string;
  businessName: string;
  suppressNudge: boolean;
}): JSX.Element {
  const store = useReviews();
  const [request, setRequest] = useState<ReviewRequest | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  // the same visit is offered on every customer page until it is reviewed or its x is pressed
  const booking = store ? createPreviewBookings(referenceDay).find((item) => item.status === "Completed" &&
    !store.reviews.some((review) => review.appointmentId === item.reference)) : undefined;
  const visitId = booking?.reference ?? "";
  const dismissed = useSyncExternalStore(subscribeToNudge, () => isNudgeDismissed(visitId), () => true);
  const nudge = booking && !dismissed && !request && !suppressNudge ? toReviewVisit(booking) : undefined;

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function openReview(visit: ReviewVisit, rating?: ReviewRating): void {
    setRequest({ visit, rating });
  }

  return (
    <CustomerReviewContext.Provider value={store ? openReview : null}>
      {children}
      {nudge && (
        <section aria-label="Rate your recent visit" className="fixed bottom-4 left-4 z-40 w-[calc(100%-2rem)] max-w-sm space-y-3 rounded-2xl border border-burnt/20 bg-brand-tint p-4 shadow-lg sm:left-5 lg:right-6 lg:left-auto">
          <div className="flex items-start gap-3">
            <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-xl text-burnt">★</span>
            <div className="min-w-0 flex-1 space-y-1">
              <span className="inline-flex rounded-full bg-white/70 px-2 py-0.5 text-xs font-medium text-muted">Completed visit</span>
              <h2 className="wrap-anywhere text-base font-semibold leading-6">How was your {nudge.service} with {nudge.specialist}?</h2>
            </div>
            <Button variant="ghost" size="xs" aria-label="Dismiss review reminder" onClick={() => dismissNudge(nudge.appointmentId)} className="-mr-2 -mt-2 size-11 shrink-0 p-0! text-muted">
              <Icon name="close" className="size-4" />
            </Button>
          </div>
          <RatingButtons rating={null} onChoose={(rating) => openReview(nudge, rating)} variant="reminder" />
          <div className="flex flex-wrap justify-end gap-2 border-t border-burnt/15 pt-3">
            <Button variant="brand" size="md" onClick={() => openReview(nudge)}>Rate visit</Button>
          </div>
        </section>
      )}
      {request && store && (
        <LeaveReviewDialog key={request.visit.appointmentId} request={request} businessName={businessName} onClose={() => setRequest(null)}
          onSubmit={(rating, comment) => {
            const submitted = store.submitReview(request.visit, previewCustomer.name, rating, comment);
            setRequest(null);
            setToast({ id: request.visit.appointmentId, type: "success", title: submitted ? "Review submitted" : "This visit has already been reviewed", description: submitted ? "Your review is pending moderation." : undefined });
          }} />
      )}
      {store && <ToastRegion toasts={toast ? [toast] : []} onDismiss={() => setToast(null)} />}
    </CustomerReviewContext.Provider>
  );
}

export function CustomerReviewAction({ visit, size = "xs" }: { visit: ReviewVisit; size?: "xs" | "dialog" }): JSX.Element | null {
  const open = useContext(CustomerReviewContext);
  const review = useReviews()?.reviews.find((item) => item.appointmentId === visit.appointmentId);
  const onCard = size === "xs";

  if (review) {
    return (
      <span className={cn("inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-brand-tint px-2.5 text-xs font-semibold text-burnt tabular-nums",
        onCard ? "h-9 max-md:h-11" : "min-h-8")}>
        Reviewed · <span aria-hidden="true">★</span> {review.rating.toFixed(1)}<span className="sr-only"> out of 5 stars</span>
      </span>
    );
  }
  if (!open) return null;
  return (
    <Button variant="outline" size={size} onClick={() => open(visit)} aria-haspopup="dialog"
      className={onCard ? "gap-1.5! rounded-full! border-burnt/20! bg-brand-tint! text-burnt! hover:bg-burnt/15!" : undefined}>
      {onCard && <span aria-hidden="true" className="grid size-4 shrink-0 place-items-center text-base leading-none">★</span>}
      Leave a Review
    </Button>
  );
}
