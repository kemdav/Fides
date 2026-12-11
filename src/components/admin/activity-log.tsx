"use client";

import { useId, useState } from "react";
import { activityExportAction, activityPageAction } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Pager } from "@/components/ui/pager";
import { SearchField } from "@/components/ui/search-field";
import { Spinner } from "@/components/ui/spinner";
import {
  categoryOptions,
  eventsCsv,
  EXPORT_LIMIT,
  formatEventTime,
  rangeOptions,
  type ActivityEvent,
  type ActivityFilters,
  type ActivityPage,
} from "@/features/activity/model";
import { downloadCsv } from "@/lib/csv";
import { cn } from "@/lib/utils";
import { ActivityDetailsDialog } from "./activity-details-dialog";
import { Icon } from "./icon";
import { PageContent, PageHeading, StatusPill, Surface } from "./primitives";
import { Select } from "./select";
import { useServerPage } from "@/components/ui/use-server-page";
import { Modal } from "@/components/ui/modal";
import { adminDialog, ResultDialog } from "./verification-dialogs";

type DialogState = { type: "event"; event: ActivityEvent } | { type: "message"; title: string; message: string } | null;

const filterLabel = "text-xs font-semibold leading-[18px]";
const NO_FILTERS: ActivityFilters = { query: "", category: "all", range: "all" };

export function ActivityLog({ initial }: { initial: ActivityPage }) {
  const [filters, setFilters] = useState<ActivityFilters>(NO_FILTERS);
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);
  const [dialog, setDialog] = useState<DialogState>(null);
  const searchId = useId();
  const { data, loading, error } = useServerPage(initial, { ...filters, page }, activityPageAction);

  function change(next: Partial<ActivityFilters>) {
    setFilters((current) => ({ ...current, ...next }));
    setPage(1);
  }

  async function exportLog() {
    setExporting(true);
    const result = await activityExportAction(filters).catch(() => null);
    setExporting(false);
    if (!result?.ok) {
      setDialog({ type: "message", title: "That did not work", message: result?.error ?? "The export did not finish. Please try again." });
      return;
    }
    const { events, total } = result.value;
    downloadCsv("fides-activity-log.csv", eventsCsv(events));
    if (total > events.length) {
      setDialog({
        type: "message",
        title: "Export is partial",
        message: `The newest ${EXPORT_LIMIT.toLocaleString()} of ${total.toLocaleString()} entries were exported. Narrow the date range for the rest.`,
      });
    }
  }

  const close = () => setDialog(null);
  const filtered = filters.query !== "" || filters.category !== "all" || filters.range !== "all";

  return (
    <PageContent>
      <PageHeading
        eyebrow="ACCOUNTABILITY"
        title="Activity log"
        description="A clear record of verification, account and pricing decisions."
        actions={
          <Button size="form" variant="secondary" onClick={() => void exportLog()} disabled={exporting || data.total === 0}>
            {exporting ? "Exporting…" : "Export log"}
          </Button>
        }
      />

      <div className="flex flex-col items-stretch gap-4 md:flex-row md:flex-wrap md:items-end">
        <div className="flex min-w-0 flex-col gap-1.5 md:min-w-[240px] md:flex-[3]">
          <label htmlFor={searchId} className={filterLabel}>
            Search activity
          </label>
          <SearchField
            id={searchId}
            value={filters.query}
            maxLength={80}
            onChange={(event) => change({ query: event.target.value })}
            placeholder="Business, person or action"
            className="sm:w-full"
          />
        </div>
        <Select
          label="Action type"
          labelClassName={filterLabel}
          value={filters.category}
          onChange={(category) => change({ category })}
          options={[...categoryOptions]}
          className="gap-1.5 md:min-w-[180px] md:flex-1"
        />
        <Select
          label="Date range"
          labelClassName={filterLabel}
          value={filters.range}
          onChange={(range) => change({ range })}
          options={[...rangeOptions]}
          className="gap-1.5 md:min-w-[180px] md:flex-1"
        />
      </div>

      <Surface className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-semibold leading-[27px]">Recent activity</h2>
          <StatusPill>
            {data.total.toLocaleString()} {data.total === 1 ? "event" : "events"}
          </StatusPill>
          {loading ? (
            <span role="status" className="flex items-center gap-2 text-xs text-muted">
              <Spinner className="size-4 text-burnt" />
              Loading…
            </span>
          ) : null}
        </div>

        {error ? (
          <p role="alert" className="rounded-lg bg-danger-bg p-3 text-sm text-danger-dark">
            {error}
          </p>
        ) : null}

        {data.events.length === 0 ? (
          <div role="status">
            <EmptyState
              compact
              title={filtered ? "No matches" : "Nothing recorded yet"}
              description={filtered ? "No activity matches your filters." : "Decisions about applications and accounts show up here."}
            />
          </div>
        ) : (
          <ul className={cn("flex flex-col gap-1", loading && "opacity-60")}>
            {data.events.map((event) => (
              <li key={event.id}>
                <button
                  type="button"
                  onClick={() => setDialog({ type: "event", event })}
                  className="flex w-full items-center gap-4 rounded-lg p-3 text-left transition-colors hover:bg-mist focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burnt/40 sm:p-[18px]"
                >
                  <Icon name="clock" className="size-6 shrink-0 text-ink" />
                  <span className="flex min-w-0 flex-col gap-1.5">
                    <span className="break-words text-sm font-semibold leading-[21px]">
                      {event.business} · {event.action}
                    </span>
                    <span className="break-words text-sm leading-[21px] text-muted">{event.actor}</span>
                    <span className="text-xs leading-[18px] text-muted">{formatEventTime(event.at, data.now)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}

        <Pager page={data.page} pages={data.pages} disabled={loading} onPage={setPage} />
      </Surface>

      <Modal {...adminDialog} open={dialog !== null} onClose={close} size="form">
        {dialog?.type === "event" ? <ActivityDetailsDialog event={dialog.event} now={data.now} onClose={close} /> : null}
        {dialog?.type === "message" ? <ResultDialog title={dialog.title} message={dialog.message} onDone={close} /> : null}
      </Modal>
    </PageContent>
  );
}
