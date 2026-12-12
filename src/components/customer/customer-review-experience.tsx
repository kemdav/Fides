"use client";

import { useEffect, useId, useState, useSyncExternalStore, useTransition } from "react";
import type { FormEvent, JSX, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { submitCustomerReviewAction } from "@/app/actions/customer-appointments";
import { Icon } from "@/components/admin/icon";
import { formatReviewDate, reviewRatings } from "@/components/reviews/review-data";
import type { ReviewRating, ReviewVisit } from "@/components/reviews/review-data";
import { reviewSentiments } from "@/components/reviews/review-presentation";
import { Button } from "@/components/ui/button";
import { DashboardModal, DashboardModalBody, DashboardModalFooter, DashboardModalHeader } from "@/components/ui/dashboard-modal";
import { inputClasses } from "@/components/ui/input";
import { ToastRegion } from "@/components/ui/toast-region";
import type { ToastMessage } from "@/components/ui/toast-region";
import { CUSTOMER_REVIEW_COMMENT_MAX } from "@/features/customer-appointments/schema";
import type { CustomerDashboardAppointment } from "@/features/customer-dashboard";
import { cn } from "@/lib/utils";
import { CustomerReviewSuccessDialog } from "./customer-review-success-dialog";

type ReviewRequest = { visit: ReviewVisit; rating?: ReviewRating };

// the reminder stays on every customer page until its x is pressed, so the choice is kept per visit in this browser
const dismissKey = "fides:customer-review-reminders-dismissed";
const DISMISSED_LIMIT = 50;
let dismissedInMemory: string | null = null;

function readDismissed(): string {
  if (dismissedInMemory !== null) return dismissedInMemory;
  try {
    return window.localStorage.getItem(dismissKey) ?? "";
  } catch {
    return "";
  }
}

function parseDismissed(snapshot: string): string[] {
  try {
    const parsed: unknown = JSON.parse(snapshot || "[]");
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

function subscribeToDismissed(listener: () => void): () => void {
  function onStorage(event: StorageEvent): void {
    if (event.key === dismissKey || event.key === null) listener();
  }
  window.addEventListener("storage", onStorage);
  window.addEventListener(dismissKey, listener);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(dismissKey, listener);
  };
}

function dismissReminder(appointmentId: string): void {
  const ids = [...parseDismissed(readDismissed()).filter((id) => id !== appointmentId), appointmentId].slice(-DISMISSED_LIMIT);
  const snapshot = JSON.stringify(ids);
  try {
    window.localStorage.setItem(dismissKey, snapshot);
    dismissedInMemory = null;
  } catch {
    // keep the dismissal for this visit to the site when storage is unavailable
    dismissedInMemory = snapshot;
  }
  window.dispatchEvent(new Event(dismissKey));
}

function toReviewVisit(appointment: CustomerDashboardAppointment): ReviewVisit {
  return {
    appointmentId: appointment.id,
    service: appointment.serviceNames.join(", ") || "Appointment",
    // an unassigned visit has no one to name
    specialist: appointment.staffId ? appointment.specialist : "",
    startsAt: appointment.startsAt,
  };
}

function RatingButtons({ rating, onChoose, variant = "modal", disabled = false }: {
  rating: ReviewRating | null;
  onChoose: (rating: ReviewRating) => void;
  variant?: "modal" | "reminder";
  disabled?: boolean;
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
              aria-label={`${value} ${value === 1 ? "star" : "stars"} · ${reviewSentiments[value]}`} aria-pressed={rating === value} disabled={disabled}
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
  onSubmit: (rating: ReviewRating, comment: string) => Promise<string | null>;
}): JSX.Element {
  const titleId = useId();
  const commentId = useId();
  const [rating, setRating] = useState<ReviewRating | null>(request.rating ?? null);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const { visit } = request;

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!rating || pending) return;
    setError("");
    startTransition(async () => {
      setError((await onSubmit(rating, comment)) ?? "");
    });
  }

  return (
    <DashboardModal open onClose={() => { if (!pending) onClose(); }} labelledBy={titleId} onSubmit={submit} className="max-w-lg!">
      <DashboardModalHeader titleId={titleId} title="Leave a Review" description={`Share your experience at ${businessName}`} onClose={onClose} />
      <DashboardModalBody>
        <div className="flex items-center gap-3 rounded-xl border border-burnt/15 bg-brand-tint/50 px-3 py-2.5 text-sm">
          <Icon name="calendar" className="size-5 shrink-0 text-burnt" />
          <div className="min-w-0">
            <p className="wrap-anywhere font-semibold">{visit.service}</p>
            <p className="wrap-anywhere text-muted">{visit.specialist && `${visit.specialist} · `}<time dateTime={visit.startsAt}>{formatReviewDate(visit.startsAt)}</time></p>
          </div>
        </div>
        <div>
          <p className="text-sm font-semibold">How was your visit?</p>
          <div className="mt-1"><RatingButtons rating={rating} onChoose={setRating} disabled={pending} /></div>
        </div>
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-x-2 text-sm">
            <label className="font-semibold" htmlFor={commentId}>Written review <span className="font-normal text-muted">(optional)</span></label>
            <span id={`${commentId}-count`} className="text-xs text-muted tabular-nums">{comment.length}/{CUSTOMER_REVIEW_COMMENT_MAX}</span>
          </div>
          <textarea id={commentId} aria-describedby={`${commentId}-count`} value={comment} maxLength={CUSTOMER_REVIEW_COMMENT_MAX} disabled={pending}
            onChange={(event) => setComment(event.target.value)} placeholder="What stood out about your visit?"
            className={cn(inputClasses(false, true), "min-h-28 font-normal")} />
        </div>
        <p className="text-sm text-muted">Your full name will appear with your review if it’s approved.</p>
        {error && <p role="alert" className="text-sm text-danger-dark">{error}</p>}
      </DashboardModalBody>
      <DashboardModalFooter>
        <Button variant="secondary" size="dialog" disabled={pending} onClick={onClose}>Cancel</Button>
        <Button variant="brand" size="dialog" type="submit" disabled={rating === null || pending}>{pending ? "Submitting…" : "Submit Review"}</Button>
      </DashboardModalFooter>
    </DashboardModal>
  );
}

export function CustomerReviewExperience({ children, businessName, tenantId, prompt, suppressNudge }: {
  children: ReactNode;
  businessName: string;
  tenantId: string;
  prompt: CustomerDashboardAppointment | null;
  suppressNudge: boolean;
}): JSX.Element {
  const router = useRouter();
  const [request, setRequest] = useState<ReviewRequest | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [reviewSubmitted, setReviewSubmitted] = useState(false);
  // hides the reminder at once, before the refreshed page no longer lists the visit
  const [reviewed, setReviewed] = useState<ReadonlySet<string>>(new Set());
  // null on the server, so the reminder never flashes before the browser's saved choice is known
  const dismissedSnapshot = useSyncExternalStore(subscribeToDismissed, readDismissed, () => null);
  const dismissed = dismissedSnapshot === null ? null : parseDismissed(dismissedSnapshot);
  const nudge = prompt && dismissed && !dismissed.includes(prompt.id) && !reviewed.has(prompt.id) && !request && !suppressNudge
    ? toReviewVisit(prompt) : undefined;

  // the reminder floats over the page, so the page gets that much extra room at the end to scroll its last controls clear of it
  const [nudgeElement, setNudgeElement] = useState<HTMLElement | null>(null);
  const [nudgeHeight, setNudgeHeight] = useState(0);
  useEffect(() => {
    if (!nudgeElement) return;
    const observer = new ResizeObserver(([entry]) => setNudgeHeight(entry?.borderBoxSize[0]?.blockSize ?? nudgeElement.offsetHeight));
    observer.observe(nudgeElement);
    return () => observer.disconnect();
  }, [nudgeElement]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function openReview(visit: ReviewVisit, rating?: ReviewRating): void {
    setRequest({ visit, rating });
  }

  /** returns an error to show in the dialog, or null when it is done */
  async function submitReview(visit: ReviewVisit, rating: ReviewRating, comment: string): Promise<string | null> {
    try {
      const result = await submitCustomerReviewAction({ tenantId, appointmentId: visit.appointmentId, rating, comment: comment.trim() });
      if (!result.ok && result.code !== "CONFLICT") return result.error;
      setReviewed((current) => new Set(current).add(visit.appointmentId));
      setRequest(null);
      if (result.ok) {
        setReviewSubmitted(true);
      } else {
        setToast({
          id: visit.appointmentId,
          type: "success",
          title: "This visit has already been reviewed",
        });
      }
      router.refresh();
      return null;
    } catch {
      return "Unable to submit your review right now.";
    }
  }

  return (
    <>
      {children}
      {nudge && nudgeHeight > 0 && <div aria-hidden="true" className="bg-powder" style={{ height: nudgeHeight + 32 }} />}
      {nudge && (
        <section ref={setNudgeElement} aria-label="Rate your recent visit" className="fixed bottom-4 left-4 z-40 w-[calc(100%-2rem)] max-w-sm space-y-3 rounded-2xl border border-burnt/20 bg-brand-tint p-4 shadow-lg sm:left-5 lg:right-6 lg:left-auto">
          <div className="flex items-start gap-3">
            <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-xl text-burnt">★</span>
            <div className="min-w-0 flex-1 space-y-1">
              <span className="inline-flex rounded-full bg-white/70 px-2 py-0.5 text-xs font-medium text-muted">Completed visit</span>
              <h2 className="wrap-anywhere text-base font-semibold leading-6">
                How was your {nudge.service}{nudge.specialist && ` with ${nudge.specialist}`}?
              </h2>
            </div>
            <Button variant="ghost" size="xs" aria-label="Dismiss review reminder" onClick={() => dismissReminder(nudge.appointmentId)} className="-mr-2 -mt-2 size-11 shrink-0 p-0! text-muted">
              <Icon name="close" className="size-4" />
            </Button>
          </div>
          <RatingButtons rating={null} onChoose={(rating) => openReview(nudge, rating)} variant="reminder" />
          <div className="flex flex-wrap justify-end gap-2 border-t border-burnt/15 pt-3">
            <Button variant="brand" size="md" onClick={() => openReview(nudge)}>Rate visit</Button>
          </div>
        </section>
      )}
      {request && (
        <LeaveReviewDialog key={request.visit.appointmentId} request={request} businessName={businessName} onClose={() => setRequest(null)}
          onSubmit={(rating, comment) => submitReview(request.visit, rating, comment)} />
      )}
      {reviewSubmitted && <CustomerReviewSuccessDialog onClose={() => setReviewSubmitted(false)} />}
      <ToastRegion toasts={toast ? [toast] : []} onDismiss={() => setToast(null)} />
    </>
  );
}
