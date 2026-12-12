"use client";

import { useId, useState, useTransition } from "react";
import type { FormEvent, JSX } from "react";
import { moderateReviewAction, replyToReviewAction } from "@/app/actions/reviews";
import { MetricCard } from "@/components/admin/metric-card";
import { Icon } from "@/components/admin/icon";
import { PageContent, PageHeading, StatusPill, Surface } from "@/components/admin/primitives";
import { RowActionMenu } from "@/components/admin/row-action-menu";
import type { RowActionMenuItem } from "@/components/admin/row-action-menu";
import { formatReviewDate } from "@/components/reviews/review-data";
import { ReviewReply, ReviewStars } from "@/components/reviews/review-presentation";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { inputClasses } from "@/components/ui/input";
import { MetricGrid } from "@/components/ui/metric-grid";
import { SearchField } from "@/components/ui/search-field";
import { MERCHANT_REPLY_MAX_LENGTH, REVIEW_RATINGS, REVIEW_STATUSES } from "@/features/reviews/schema";
import type { MerchantReviewView, ModerateReviewInput, ReviewRatingSummary, ReviewStatus } from "@/features/reviews";
import type { WorkspaceRole } from "@/lib/merchant/workspace-roles";
import type { ActionResult } from "@/lib/result";
import { cn, getInitials } from "@/lib/utils";
import { MerchantSidebar } from "../merchant-sidebar";
import { StatusFilterToolbar } from "../status-filter-toolbar";

const reviewStatusLabels: Record<ReviewStatus, string> = {
  pending: "Pending",
  published: "Approved",
  hidden: "Hidden",
};
const filters = ["all", ...REVIEW_STATUSES] as const;
type Filter = (typeof filters)[number];
const filterOptions = filters.map((option) => ({
  value: option,
  label: option === "all" ? "All" : reviewStatusLabels[option],
}));
const maximumRating = Math.max(...REVIEW_RATINGS);

const statusClasses: Record<ReviewStatus, string> = {
  pending: "bg-brand-tint! text-burnt!",
  published: "bg-wash! text-success!",
  hidden: "text-muted!",
};

export function ReviewsView({ slug, tenantId, result, businessName, userName, userRole }: {
  slug: string;
  tenantId: string;
  result: ActionResult<{ reviews: MerchantReviewView[]; summary: ReviewRatingSummary }>;
  businessName: string;
  userName?: string;
  userRole: WorkspaceRole;
}): JSX.Element {
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const reviews = result.ok ? result.value.reviews : [];
  const query = search.trim().toLowerCase();
  const visible = reviews.filter(({ status, customerName, serviceName }) =>
    (filter === "all" || status === filter) &&
    (customerName.toLowerCase().includes(query) || serviceName?.toLowerCase().includes(query)),
  );
  const pendingCount = reviews.filter(({ status }) => status === "pending").length;
  const repliedCount = reviews.filter(({ merchantReply }) => Boolean(merchantReply)).length;
  const responseRate = reviews.length ? Math.round(repliedCount / reviews.length * 100) : 0;
  const averageRating = result.ok ? result.value.summary.averageRating : 0;
  const pendingShare = reviews.length ? pendingCount / reviews.length * 100 : 0;

  return (
    <div className="flex min-h-dvh flex-col bg-powder text-ink lg:flex-row">
      <MerchantSidebar basePath={`/${slug}`} businessName={businessName} userName={userName}
        userRole={userRole} pendingReviews={pendingCount} />
      <PageContent className="min-w-0 flex-1">
        <PageHeading title="Reviews" description="Moderate customer reviews and share your studio’s replies." />
        {result.ok ? (
          <>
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
                  <li key={review.id} className="min-w-0">
                    <ModerationCard review={review} businessName={businessName} tenantId={tenantId} />
                  </li>
                ))}
              </ul>
            ) : (
              <Surface className="rounded-xl border border-hairline">
                {reviews.length
                  ? <EmptyState title="No Matching Reviews" description="Try a different status or search." />
                  : <EmptyState title="No Reviews Yet" description="Customer reviews will appear here after they’re submitted." />}
              </Surface>
            )}
          </>
        ) : (
          <Surface><p role="alert" className="text-sm text-danger-dark">{result.error}</p></Surface>
        )}
      </PageContent>
    </div>
  );
}

function ModerationCard({ review, businessName, tenantId }: {
  review: MerchantReviewView;
  businessName: string;
  tenantId: string;
}): JSX.Element {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const replyId = useId();
  const titleId = useId();
  const menuLabel = `Review actions for ${review.customerName}`;
  const visitDetails = [review.serviceName, review.staffName].filter(Boolean).join(" · ");
  const actions: RowActionMenuItem[] = [];
  if (review.status !== "published") actions.push({ label: "Approve", tone: "primary", onClick: () => changeStatus("published") });
  if (review.status !== "hidden") actions.push({ label: "Hide", tone: "danger", onClick: () => changeStatus("hidden") });
  actions.push({ label: review.merchantReply ? "Edit Reply" : "Reply", onClick: () => setDraft(review.merchantReply ?? "") });

  function changeStatus(status: ModerateReviewInput["status"]): void {
    setError(null);
    startTransition(async () => {
      const result = await moderateReviewAction({ tenantId, reviewId: review.id, status });
      if (!result.ok) setError(result.error);
    });
  }

  function submitReply(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (isPending || !draft?.trim()) return;
    setError(null);
    startTransition(async () => {
      const result = await replyToReviewAction({ tenantId, reviewId: review.id, reply: draft });
      if (result.ok) setDraft(null);
      else setError(result.error);
    });
  }

  return (
    <Surface aria-labelledby={titleId} className="flex flex-col gap-4 rounded-xl border border-hairline">
      <header className="flex items-start justify-between gap-3 sm:gap-4">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-tint text-sm font-semibold text-burnt sm:size-11">{getInitials(review.customerName)}</span>
          <div className="grid min-w-0 gap-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h2 id={titleId} className="wrap-anywhere text-base/6 font-semibold">{review.customerName}</h2>
              <StatusPill tone="neutral" className={cn("rounded-full!", statusClasses[review.status])}>{reviewStatusLabels[review.status]}</StatusPill>
            </div>
            {visitDetails && <p className="wrap-anywhere text-sm/5 text-body">{visitDetails}</p>}
            {review.appointmentStartsAt && (
              <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs/5 text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <Icon name="clock" className="size-3.5 shrink-0" />
                  <span>Visited <time dateTime={review.appointmentStartsAt}>{formatReviewDate(review.appointmentStartsAt)}</time></span>
                </span>
                <span className="inline-flex items-center gap-2 whitespace-nowrap">
                  <span aria-hidden="true" className="hidden md:inline">·</span>
                  Asia/Manila (UTC+8)
                </span>
              </p>
            )}
          </div>
        </div>
        <div className="hidden flex-wrap items-center gap-2 sm:flex">
          {actions.map(({ label, onClick, tone }) => (
            <Button key={label} variant={tone === "primary" ? "brand" : "outline"} size="xs" disabled={isPending} onClick={onClick}
              className={tone === "danger" ? "text-danger-dark! hover:border-danger/30! hover:bg-danger-bg!" : undefined}>
              {label}
            </Button>
          ))}
        </div>
        <Button variant="outline" size="xs" aria-label={menuLabel} aria-haspopup="menu" aria-expanded={anchor !== null} disabled={isPending}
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
        {error && <p role="alert" className="text-sm text-danger-dark">{error}</p>}
        {draft === null ? (
          review.merchantReply && <ReviewReply businessName={businessName} comment={review.merchantReply} />
        ) : (
          <form onSubmit={submitReply} className="space-y-3 rounded-lg border border-hairline bg-mist p-3 sm:p-4">
            <label htmlFor={replyId} className="block wrap-anywhere text-sm font-semibold">Reply as {businessName}</label>
            <textarea autoFocus id={replyId} aria-describedby={`${replyId}-count`} value={draft} maxLength={MERCHANT_REPLY_MAX_LENGTH} disabled={isPending}
              onChange={(event) => setDraft(event.target.value)} className={cn(inputClasses(false, true), "min-h-24 font-normal")} />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span id={`${replyId}-count`} className="text-xs text-muted tabular-nums">{draft.length}/{MERCHANT_REPLY_MAX_LENGTH}</span>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" size="xs" disabled={isPending} onClick={() => setDraft(null)}>Cancel</Button>
                <Button variant="brand" size="xs" type="submit" disabled={isPending || !draft.trim()}>Save Reply</Button>
              </div>
            </div>
          </form>
        )}
      </div>
    </Surface>
  );
}
