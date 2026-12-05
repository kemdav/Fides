"use client";

import { useId, useState } from "react";
import type { FormEvent, JSX } from "react";
import { MetricCard } from "@/components/admin/metric-card";
import { Icon } from "@/components/admin/icon";
import { PageContent, PageHeading, StatusPill, Surface } from "@/components/admin/primitives";
import { RowActionMenu } from "@/components/admin/row-action-menu";
import type { RowActionMenuItem } from "@/components/admin/row-action-menu";
import { averageReviewRating, formatReviewDate, reviewLimit, reviewStatusLabels, reviewStatuses, reviewsWorkspace } from "@/components/reviews/review-data";
import type { Review, ReviewStatus } from "@/components/reviews/review-data";
import { ReviewReply, ReviewStars } from "@/components/reviews/review-presentation";
import { useReviews } from "@/components/reviews/reviews-context";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { inputClasses } from "@/components/ui/input";
import { MetricGrid } from "@/components/ui/metric-grid";
import { SearchField } from "@/components/ui/search-field";
import type { WorkspaceRole } from "@/lib/merchant/workspace-roles";
import { cn, getInitials } from "@/lib/utils";
import { MerchantSidebar } from "../merchant-sidebar";

const filters = ["all", ...reviewStatuses] as const;
type Filter = (typeof filters)[number];

const statusClasses: Record<ReviewStatus, string> = {
  pending: "bg-brand-tint! text-burnt!",
  approved: "bg-selected! text-ink!",
  hidden: "bg-mist! text-muted!",
};

export function ReviewsView({ businessName, userName, userRole }: {
  businessName: string;
  userName?: string;
  userRole: WorkspaceRole;
}): JSX.Element | null {
  const store = useReviews();
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  if (!store) return null;

  const { reviews } = store;
  const query = search.trim().toLowerCase();
  const visible = reviews.filter(({ status, customer, service }) =>
    (filter === "all" || status === filter) &&
    (customer.toLowerCase().includes(query) || service.toLowerCase().includes(query)),
  ).sort((a, b) => Date.parse(b.reviewedAt) - Date.parse(a.reviewedAt));
  const pendingCount = reviews.filter(({ status }) => status === "pending").length;
  const repliedCount = reviews.filter(({ reply }) => Boolean(reply)).length;
  const responseRate = reviews.length ? Math.round(repliedCount / reviews.length * 100) : 0;

  return (
    <div className="flex min-h-dvh flex-col bg-powder text-ink lg:flex-row">
      <MerchantSidebar basePath={`/${reviewsWorkspace}`} businessName={businessName} userName={userName} userRole={userRole} />
      <PageContent className="min-w-0 flex-1">
        <PageHeading title="Reviews" description="Moderate customer reviews and share your studio’s replies." />
        <MetricGrid aria-label="Review summary">
          <MetricCard compact label="Average rating" value={reviews.length ? `${averageReviewRating(reviews).toFixed(1)} ★` : "—"} caption="Across all submitted reviews" />
          <MetricCard compact label="Total reviews" value={reviews.length} caption="All submissions" />
          <MetricCard compact label="Pending moderation" value={pendingCount} caption="Waiting for a decision" />
          <MetricCard compact label="Response rate" value={`${responseRate}%`} caption={`${repliedCount} with a studio reply`} />
        </MetricGrid>

        <Surface className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-hairline">
          <div role="group" aria-label="Filter reviews by status" className="flex flex-wrap gap-1.5">
            {filters.map((option) => (
              <Button key={option} variant="outline" size="xs" aria-pressed={filter === option} onClick={() => setFilter(option)}
                className="rounded-full px-2.5! text-xs! aria-pressed:border-burnt/30 aria-pressed:bg-brand-tint aria-pressed:text-burnt sm:px-3!">
                {option === "all" ? "All" : reviewStatusLabels[option]}
              </Button>
            ))}
          </div>
          <SearchField aria-label="Search reviews" placeholder="Search customer or service" value={search}
            onChange={(event) => setSearch(event.target.value)} className="w-full sm:w-64" />
        </Surface>

        <p role="status" className="sr-only">{visible.length} {visible.length === 1 ? "review" : "reviews"} shown</p>
        {visible.length ? (
          <ul className="grid min-w-0 gap-3">
            {visible.map((review) => (
              <li key={review.appointmentId} className="min-w-0">
                <ModerationCard review={review} businessName={businessName}
                  onStatusChange={(status) => store.setReviewStatus(review.appointmentId, status)}
                  onReply={(reply) => store.saveReply(review.appointmentId, reply)} />
              </li>
            ))}
          </ul>
        ) : (
          <Surface className="rounded-xl border border-hairline">
            <EmptyState title="No matching reviews" description="Try a different status or search." />
          </Surface>
        )}
      </PageContent>
    </div>
  );
}

function ModerationCard({ review, businessName, onStatusChange, onReply }: {
  review: Review;
  businessName: string;
  onStatusChange: (status: ReviewStatus) => void;
  onReply: (reply: string) => void;
}): JSX.Element {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const replyId = useId();
  const titleId = useId();
  const menuLabel = `Review actions for ${review.customer}`;
  const actions: RowActionMenuItem[] = [];
  if (review.status !== "approved") actions.push({ label: "Approve", tone: "primary", onClick: () => onStatusChange("approved") });
  if (review.status !== "hidden") actions.push({ label: "Hide", onClick: () => onStatusChange("hidden") });
  actions.push({ label: review.reply ? "Edit Reply" : "Reply", onClick: () => setDraft(review.reply ?? "") });

  function submitReply(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!draft?.trim()) return;
    onReply(draft);
    setDraft(null);
  }

  return (
    <Surface aria-labelledby={titleId} className="space-y-4 rounded-xl border border-hairline">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-tint text-sm font-semibold text-burnt">{getInitials(review.customer)}</span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h2 id={titleId} className="wrap-anywhere text-base font-semibold">{review.customer}</h2>
              <StatusPill tone="neutral" className={cn("rounded-full!", statusClasses[review.status])}>{reviewStatusLabels[review.status]}</StatusPill>
            </div>
            <p className="mt-1 wrap-anywhere text-sm text-body">{review.service} · {review.specialist}</p>
            <p className="mt-1 text-xs text-muted">
              Visited <time dateTime={review.startsAt}>{formatReviewDate(review.startsAt)}</time> · Asia/Manila (UTC+8)
            </p>
          </div>
        </div>
        <div className="hidden flex-wrap items-center gap-2 sm:flex">
          {actions.map(({ label, onClick, tone }) => (
            <Button key={label} variant={tone === "primary" ? "brand" : "outline"} size="xs" onClick={onClick}>{label}</Button>
          ))}
        </div>
        <Button variant="outline" size="xs" aria-label={menuLabel} aria-haspopup="menu" aria-expanded={anchor !== null}
          className="size-11 shrink-0 p-0! sm:hidden" onClick={(event) => setAnchor(anchor ? null : event.currentTarget)}>
          <Icon name="more" weight="fill" className="size-5" />
        </Button>
        <RowActionMenu label={menuLabel} isOpen={anchor !== null} anchorEl={anchor} portalContainer={anchor?.parentElement ?? undefined}
          onClose={() => setAnchor(null)} items={actions} />
      </div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <ReviewStars rating={review.rating} className="text-lg" />
        <span className="text-sm font-semibold text-burnt tabular-nums">{review.rating.toFixed(1)}</span>
      </div>
      <p className="whitespace-pre-wrap wrap-anywhere text-sm leading-6 text-body">{review.comment || "Rating only"}</p>
      {draft === null ? (
        review.reply && <ReviewReply businessName={businessName} comment={review.reply} />
      ) : (
        <form onSubmit={submitReply} className="space-y-3 rounded-lg border border-hairline bg-mist p-3 sm:p-4">
          <label htmlFor={replyId} className="block text-sm font-semibold">Reply as {businessName}</label>
          <textarea autoFocus id={replyId} aria-describedby={`${replyId}-count`} value={draft} maxLength={reviewLimit}
            onChange={(event) => setDraft(event.target.value)} className={cn(inputClasses(false, true), "min-h-24 font-normal")} />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span id={`${replyId}-count`} className="text-xs text-muted tabular-nums">{draft.length}/{reviewLimit}</span>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="xs" onClick={() => setDraft(null)}>Cancel</Button>
              <Button variant="brand" size="xs" type="submit" disabled={!draft.trim()}>Save reply</Button>
            </div>
          </div>
        </form>
      )}
    </Surface>
  );
}
