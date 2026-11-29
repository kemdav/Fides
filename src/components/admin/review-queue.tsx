"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { SearchField } from "@/components/ui/search-field";
import {
  daysWaiting,
  formatReviewDate,
  formatWaiting,
  isOverdue,
  matchesQuery,
  sortItems,
  statusLabels,
  tabOf,
  type ReviewItem,
  type ReviewSort,
  type ReviewStatus,
  type ReviewTab,
} from "@/features/verification/model";
import { cn } from "@/lib/utils";
import { StatusPill, Surface, type PillTone } from "./primitives";
import { Select } from "./select";
import { EmptyState } from "@/components/ui/empty-state";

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

type ReviewQueueProps = {
  title: string;
  items: QueueEntry[];
  now: string;
  initialTab?: ReviewTab;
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
            <StatusPill tone={statusTones[entry.status]} className="max-w-[110px] whitespace-normal text-center">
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

export function ReviewQueue({ title, items, now, initialTab = "pending", selectedId, onSelect, onTabChange, hrefFor, className }: ReviewQueueProps) {
  const [tab, setTab] = useState<ReviewTab>(initialTab);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<ReviewSort | null>(null);
  const searchId = useId();
  const panelId = useId();

  const order = sort ?? (tab === "pending" || tab === "changes_requested" ? "oldest" : "newest");
  const pendingCount = items.filter((item) => item.status === "pending").length;
  const rows = useMemo(
    () => sortItems(items.filter((item) => tabOf(item.status) === tab && matchesQuery(item, query)), order),
    [items, tab, query, order]
  );

  return (
    <Surface className={cn("flex flex-col gap-2", className)}>
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold leading-[27px]">{title}</h2>
        <StatusPill>{pendingCount} pending</StatusPill>
      </div>

      <div role="tablist" aria-label="Submission status" className="flex flex-wrap items-center gap-x-5 gap-y-1 py-1 text-xs">
        {tabs.map((item) => {
          const active = item.tab === tab;
          return (
            <button
              key={item.tab}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={panelId}
              onClick={() => {
                setTab(item.tab);
                setSort(null);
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
        <div className="flex min-w-[220px] flex-1 flex-col gap-2">
          <label htmlFor={searchId} className="text-sm font-semibold leading-6 opacity-80">
            Search submissions
          </label>
          <SearchField
            id={searchId}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Name, email or reference"
            className="sm:w-full"
          />
        </div>
        <Select
          label="Sort by"
          value={order}
          onChange={setSort}
          options={[
            { value: "oldest", label: "Oldest first" },
            { value: "newest", label: "Newest first" },
          ]}
          className="w-full sm:w-[163px]"
        />
      </div>

      <div id={panelId} role="tabpanel" className="flex max-h-[640px] flex-col gap-2 overflow-y-auto">
        {rows.length === 0 ? (
          <div role="status">
            <EmptyState
              compact
              title={query.trim() ? "No matches" : "Nothing here yet"}
              description={query.trim() ? "No submissions match your search." : "No submissions in this view."}
            />
          </div>
        ) : (
          rows.map((entry) => (
            <QueueRow
              key={entry.id}
              entry={entry}
              now={now}
              selected={entry.id === selectedId}
              onSelect={onSelect}
              href={hrefFor?.(entry.id)}
            />
          ))
        )}
      </div>
    </Surface>
  );
}
