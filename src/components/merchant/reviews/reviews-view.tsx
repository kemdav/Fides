"use client";

import { useId, useState } from "react";
import type { FormEvent, JSX } from "react";
import { MetricCard } from "@/components/admin/metric-card";
import { Icon } from "@/components/admin/icon";
import { PageContent, PageHeading, StatusPill, Surface } from "@/components/admin/primitives";
import { RowActionMenu } from "@/components/admin/row-action-menu";
import type { RowActionMenuItem } from "@/components/admin/row-action-menu";
import { averageReviewRating, formatReviewDate, reviewLimit, reviewRatings, reviewStatusLabels, reviewStatuses, reviewsWorkspace } from "@/components/reviews/review-data";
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
import { StatusFilterToolbar } from "../status-filter-toolbar";

const filters = ["all", ...reviewStatuses] as const;
type Filter = (typeof filters)[number];
const filterOptions = filters.map((option) => ({
  value: option,
  label: option === "all" ? "All" : reviewStatusLabels[option],
}));
const maximumRating = Math.max(...reviewRatings);

const statusClasses: Record<ReviewStatus, string> = {
  pending: "bg-brand-tint! text-burnt!",
  approved: "bg-wash! text-success!",
  hidden: "text-muted!",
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
  const averageRating = averageReviewRating(reviews);
  const pendingShare = reviews.length ? pendingCount / reviews.length * 100 : 0;

  return (
    <div className="flex min-h-dvh flex-col bg-powder text-ink lg:flex-row">
      <MerchantSidebar basePath={`/${reviewsWorkspace}`} businessName={businessName} userName={userName} userRole={userRole} />
      <PageContent className="min-w-0 flex-1">
        <PageHeading title="Reviews" description="Moderate customer reviews and share your studio’s replies." />
        <MetricGrid aria-label="Review summary" className="*:border *:border-hairline *:tabular-nums [&>:first-child]:border-transparent">
          <MetricCard
            featured
            largeValue
            icon="sparkles"
            label="Average Rating"
            value={reviews.length ? `${averageRating.toFixed(1)} ★` : "—"}
            caption="Across all submitted reviews"
            progress={averageRating / maximumRating * 100}
          />
          <MetricCard
            icon="clipboard-list"
            label="Total Reviews"
            value={reviews.length}
            caption="All submissions"
            progress={reviews.length ? 100 : 0}
          />
          <MetricCard
            icon="clock"
            label="Pending Moderation"
            value={pendingCount}
            caption="Waiting for a decision"
            progress={pendingShare}
          />
          <MetricCard
            icon="letter"
            label="Response Rate"
            value={responseRate}
            valueSuffix="%"
            caption={`${repliedCount} with a studio reply`}
            progress={responseRate}
          />
        </MetricGrid>

        <Surface className="border border-hairline p-0!">
          <StatusFilterToolbar label="Filter reviews by status" options={filterOptions} value={filter} onChange={setFilter}>
            <SearchField aria-label="Search reviews" placeholder="Search customer or service" value={search}
              onChange={(event) => setSearch(event.target.value)} />
          </StatusFilterToolbar>
        </Surface>

        <p role="status" className="sr-only">{visible.length} {visible.length === 1 ? "review" : "reviews"} shown</p>
        {visible.length ? (
          <ul className="grid min-w-0 gap-4">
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
            <EmptyState title="No Matching Reviews" description="Try a different status or search." />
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
  if (review.status !== "hidden") actions.push({ label: "Hide", tone: "danger", onClick: () => onStatusChange("hidden") });
  actions.push({ label: review.reply ? "Edit Reply" : "Reply", onClick: () => setDraft(review.reply ?? "") });

  function submitReply(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!draft?.trim()) return;
    onReply(draft);
    setDraft(null);
  }

  return (
    <Surface aria-labelledby={titleId} className="flex flex-col gap-4 rounded-xl border border-hairline">
      <header className="flex items-start justify-between gap-3 sm:gap-4">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-tint text-sm font-semibold text-burnt sm:size-11">{getInitials(review.customer)}</span>
          <div className="grid min-w-0 gap-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h2 id={titleId} className="wrap-anywhere text-base/6 font-semibold">{review.customer}</h2>
              <StatusPill tone="neutral" className={cn("rounded-full!", statusClasses[review.status])}>{reviewStatusLabels[review.status]}</StatusPill>
            </div>
            <p className="wrap-anywhere text-sm/5 text-body">{review.service} · {review.specialist}</p>
            <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs/5 text-muted">
              <span className="inline-flex items-center gap-1.5">
                <Icon name="clock" className="size-3.5 shrink-0" />
                <span>Visited <time dateTime={review.startsAt}>{formatReviewDate(review.startsAt)}</time></span>
              </span>
              <span className="inline-flex items-center gap-2 whitespace-nowrap">
                <span aria-hidden="true" className="hidden md:inline">·</span>
                Asia/Manila (UTC+8)
              </span>
            </p>
          </div>
        </div>
        <div className="hidden flex-wrap items-center gap-2 sm:flex">
          {actions.map(({ label, onClick, tone }) => (
            <Button key={label} variant={tone === "primary" ? "brand" : "outline"} size="xs" onClick={onClick}
              className={tone === "danger" ? "text-danger-dark! hover:border-danger/30! hover:bg-danger-bg!" : undefined}>
              {label}
            </Button>
          ))}
        </div>
        <Button variant="outline" size="xs" aria-label={menuLabel} aria-haspopup="menu" aria-expanded={anchor !== null}
          className="size-11 shrink-0 p-0! sm:hidden" onClick={(event) => setAnchor(anchor ? null : event.currentTarget)}>
          <Icon name="more" weight="fill" className="size-5" />
        </Button>
        <RowActionMenu label={menuLabel} isOpen={anchor !== null} anchorEl={anchor} portalContainer={anchor?.parentElement ?? undefined}
          onClose={() => setAnchor(null)} items={actions} />
      </header>
      <div className="grid min-w-0 gap-3 border-t border-hairline pt-4 sm:pl-14">
        <div className="flex items-center gap-2.5">
          <ReviewStars rating={review.rating} className="text-xl" />
          <span aria-hidden="true" className="rounded-md bg-mist px-2 py-0.5 text-xs/5 font-semibold text-ink tabular-nums">{review.rating.toFixed(1)}</span>
        </div>
        <p className={cn("whitespace-pre-wrap wrap-anywhere text-sm/6", review.comment ? "text-body" : "text-muted")}>
          {review.comment || "Rating only"}
        </p>
        {draft === null ? (
          review.reply && <ReviewReply businessName={businessName} comment={review.reply} />
        ) : (
          <form onSubmit={submitReply} className="space-y-3 rounded-lg border border-hairline bg-mist p-3 sm:p-4">
            <label htmlFor={replyId} className="block wrap-anywhere text-sm font-semibold">Reply as {businessName}</label>
            <textarea autoFocus id={replyId} aria-describedby={`${replyId}-count`} value={draft} maxLength={reviewLimit}
              onChange={(event) => setDraft(event.target.value)} className={cn(inputClasses(false, true), "min-h-24 font-normal")} />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span id={`${replyId}-count`} className="text-xs text-muted tabular-nums">{draft.length}/{reviewLimit}</span>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" size="xs" onClick={() => setDraft(null)}>Cancel</Button>
                <Button variant="brand" size="xs" type="submit" disabled={!draft.trim()}>Save Reply</Button>
              </div>
            </div>
          </form>
        )}
      </div>
    </Surface>
  );
}
