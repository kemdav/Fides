"use client";

import Link from "next/link";
import { useState } from "react";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { formatEventTime, type ActivityEvent } from "@/features/activity/model";
import { ActivityDetailsDialog } from "../activity-details-dialog";
import { Icon } from "../icon";
import { Surface } from "../primitives";
import { adminDialog } from "../verification-dialogs";

export function RecentDecisions({ events, now }: { events: ActivityEvent[]; now: string }) {
  const [selected, setSelected] = useState<ActivityEvent | null>(null);

  return (
    <Surface className="flex flex-col gap-3 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
        <h2 className="text-[17px] font-bold leading-[27px]">Recent decisions</h2>
        <Link
          href="/admin/activity"
          className="inline-flex min-h-11 items-center gap-1.5 rounded text-sm font-semibold leading-6 text-burnt underline underline-offset-2 hover:text-burnt-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burnt/40"
        >
          View log
          <Icon name="arrow-right" weight="medium" className="size-4" />
        </Link>
      </div>
      {events.length === 0 ? (
        <EmptyState compact title="No decisions yet" description="Approvals, rejections and account changes show up here." />
      ) : (
        <ul className="flex flex-col">
          {events.map((event) => (
            <li key={event.id} className="border-b border-line py-1 last:border-b-0">
              <button
                type="button"
                onClick={() => setSelected(event)}
                className="flex w-full gap-[14px] rounded-lg px-2 py-3 text-left transition-colors hover:bg-mist focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burnt/40"
              >
                <Icon name="clock" className="size-5 shrink-0 text-ink" />
                <span className="flex min-w-0 flex-1 flex-col gap-[5px]">
                  <span className="truncate text-sm font-bold leading-[21px]">{event.business}</span>
                  <span className="truncate text-sm leading-[21px] text-muted">
                    {event.action} · {event.actor}
                  </span>
                  <span className="truncate text-xs leading-[18px] text-muted">{formatEventTime(event.at, now)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <Modal {...adminDialog} open={selected !== null} onClose={() => setSelected(null)} size="form">
        {selected ? <ActivityDetailsDialog event={selected} now={now} onClose={() => setSelected(null)} /> : null}
      </Modal>
    </Surface>
  );
}
