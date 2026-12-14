"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { reviewPageAction } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Pager } from "@/components/ui/pager";
import { SearchField } from "@/components/ui/search-field";
import { Spinner } from "@/components/ui/spinner";
import {
  daysWaiting,
  defaultSort,
  formatReviewDate,
  formatWaiting,
  isOverdue,
  statusLabels,
  type ReviewItem,
  type ReviewPage,
  type ReviewQuery,
  type ReviewStatus,
  type ReviewTab,
} from "@/features/verification/model";
import { cn } from "@/lib/utils";
import { StatusPill, Surface, type PillTone } from "./primitives";
import { Select } from "./select";
import { useServerPage } from "@/components/ui/use-server-page";

export const statusTones: Record<ReviewStatus, PillTone> = {
  pending: "warning",
  changes_requested: "info",
  approved: "success",
  suspended: "danger",
  rejected: "danger",
};

const tabs: { tab: ReviewTab; label: string }[] = [
  { tab: "pending", label: "Pending" },
  { tab: "changes_requested", label: "Changes requested" },
  { tab: "approved", label: "Approved" },
  { tab: "rejected", label: "Rejected" },
];

export type QueueEntry = Pick<
  ReviewItem,
  "id" | "status" | "reference" | "initials" | "business" | "category" | "owner" | "email" | "waitingSince" | "decidedAt"
>;

/** which tab, search, order and page the queue shows, and that page from the server */
export function useReviewQueue(initial: ReviewPage) {
  const [query, setQuery] = useState<ReviewQuery>({ tab: initial.tab, query: "", sort: defaultSort(initial.tab), page: 1 });
  const [retryToken, setRetryToken] = useState(0);
  const server = useServerPage(initial, query, reviewPageAction, { revision: retryToken });
  // anything but turning the page starts from the first one again
  const change = (next: Partial<ReviewQuery>) => setQuery((current) => ({ ...current, page: 1, ...next }));
  const retry = () => setRetryToken((count) => count + 1);
  // until the new tab arrives there is nothing of it to show
  const switching = server.loading && server.data.tab !== query.tab;
  const tabMismatch = server.data.tab !== query.tab;
  return { query, change, retry, switching, items: tabMismatch ? [] : server.data.items, ...server };
}

type ReviewQueueProps = {
  title: string;
  queue: ReturnType<typeof useReviewQueue>;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  onTabChange?: (tab: ReviewTab) => void;
  hrefFor?: (id: string) => string;
  className?: string;
};

function QueueRow({
  entry,
  now,
  selected,
  onSelect,
  href,
}: {
  entry: QueueEntry;
  now: string;
  selected: boolean;
  onSelect?: (id: string) => void;
  href?: string;
}) {
  const className = cn(
    "flex min-h-16 w-full items-center gap-3 rounded-[10px] px-3 py-2 text-left",
    "transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burnt/40",
    selected ? "bg-selected" : "hover:bg-mist"
  );
  const content = (
    <>
      <span className="flex w-[43px] shrink-0 items-center justify-center rounded-[10px] bg-wash p-[10px] text-base font-semibold leading-6">
        {entry.initials}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="truncate text-sm font-semibold leading-[21px]">{entry.business}</span>
        <span className="truncate text-xs leading-[18px] text-muted">{entry.category}</span>
      </span>
      <span className="flex shrink-0 flex-col items-center gap-1 sm:min-w-[100px]">
        {entry.status === "pending" ? (
          <>
            <StatusPill tone={isOverdue(entry, now) ? "danger" : "warning"}>
              {formatWaiting(daysWaiting(entry.waitingSince, now))}
            </StatusPill>
            <span className="text-xs leading-[18px] text-muted">{isOverdue(entry, now) ? "Overdue" : "Pending"}</span>
          </>
        ) : (
          <>
            <StatusPill tone={statusTones[entry.status]}>
              {statusLabels[entry.status]}
            </StatusPill>
            {entry.decidedAt ? <span className="text-xs leading-[18px] text-muted">{formatReviewDate(entry.decidedAt)}</span> : null}
          </>
        )}
      </span>
    </>
  );

  return href ? (
    <Link href={href} className={className}>
      {content}
    </Link>
  ) : (
    <button type="button" onClick={() => onSelect?.(entry.id)} aria-pressed={selected} className={className}>
      {content}
    </button>
  );
}

export function ReviewQueue({ title, queue, selectedId, onSelect, onTabChange, hrefFor, className }: ReviewQueueProps) {
  const { query, change, data, items, loading, switching, error, retry } = queue;
  const searchId = useId();
  const panelId = useId();

  return (
    <Surface className={cn("flex flex-col gap-2", className)}>
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold leading-[27px]">{title}</h2>
        <StatusPill>{data.pending} pending</StatusPill>
      </div>

      <div role="tablist" aria-label="Submission status" className="flex flex-wrap items-center gap-x-5 gap-y-1 py-1 text-xs">
        {tabs.map((item) => {
          const active = item.tab === query.tab;
          return (
            <button
              key={item.tab}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={panelId}
              onClick={() => {
                change({ tab: item.tab, sort: defaultSort(item.tab) });
                onTabChange?.(item.tab);
              }}
              className={cn(
                "py-1.5 leading-[18px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burnt/40",
                active ? "font-semibold text-burnt" : "text-muted hover:text-ink"
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <div className="flex min-w-[260px] flex-1 flex-col gap-2">
          <label htmlFor={searchId} className="text-sm font-semibold leading-6 opacity-80">
            Search submissions
          </label>
          <SearchField
            id={searchId}
            value={query.query}
            maxLength={80}
            onChange={(event) => change({ query: event.target.value })}
            placeholder="Name, email or reference"
            className="sm:w-full"
          />
        </div>
        <Select
          label="Sort by"
          value={query.sort}
          onChange={(sort) => change({ sort })}
          options={[
            { value: "oldest", label: "Oldest first" },
            { value: "newest", label: "Newest first" },
          ]}
          className="w-full sm:w-[163px]"
        />
      </div>

      {error ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-danger-bg p-3 text-sm text-danger-dark">
          <p>{error}</p>
          <Button variant="outline" size="xs" onClick={retry}>
            Try again
          </Button>
        </div>
      ) : null}

      <div id={panelId} role="tabpanel" aria-busy={loading} className="flex flex-col gap-2">
        {switching ? (
          <div role="status" className="flex justify-center py-8">
            <Spinner className="size-6 text-burnt" />
            <span className="sr-only">Loading…</span>
          </div>
        ) : items.length === 0 ? (
          <div role="status">
            <EmptyState
              compact
              title={query.query.trim() ? "No matches" : "Nothing here yet"}
              description={query.query.trim() ? "No submissions match your search." : "No submissions in this view."}
            />
          </div>
        ) : (
          <div className={cn("flex flex-col gap-2", loading && "opacity-60")}>
            {items.map((entry) => (
              <QueueRow
                key={entry.id}
                entry={entry}
                now={data.now}
                selected={entry.id === selectedId}
                onSelect={onSelect}
                href={hrefFor?.(entry.id)}
              />
            ))}
          </div>
        )}
      </div>

      {switching ? null : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs leading-4 text-subtle">
            Showing {items.length} of {data.total.toLocaleString()}
          </p>
          <Pager page={data.page} pages={data.pages} disabled={loading} onPage={(page) => change({ page })} />
        </div>
      )}
    </Surface>
  );
}
