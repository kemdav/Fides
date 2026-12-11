"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { setSupportStatusAction, supportPageAction } from "@/app/actions/admin";
import { buttonClasses, Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Pager } from "@/components/ui/pager";
import { SearchField } from "@/components/ui/search-field";
import { Spinner } from "@/components/ui/spinner";
import { useServerPage } from "@/components/ui/use-server-page";
import { replyHref, statusLabels, type SupportItem, type SupportPage, type SupportStatus, type SupportStatusFilter } from "@/features/support/model";
import { formatDay } from "@/features/tenants/model";
import { cn } from "@/lib/utils";
import { Icon } from "./icon";
import { Cell, PageContent, PageHeading, StatusPill, Surface, type PillTone } from "./primitives";
import { RowActions, type RowActionMenuItem } from "./row-action-menu";
import { Select } from "./select";
import { Modal } from "@/components/ui/modal";
import { adminDialog, FormCard } from "./verification-dialogs";

const statusOptions: { value: SupportStatusFilter; label: string }[] = [
  { value: "new", label: "New" },
  { value: "answered", label: "Answered" },
  { value: "archived", label: "Archived" },
  { value: "all", label: "All messages" },
];

const tones: Record<SupportStatus, PillTone> = { new: "warning", answered: "success", archived: "neutral" };
const grid = "md:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)_minmax(0,1.6fr)_minmax(0,0.7fr)_90px_44px]";

function MessageDialog({ item, onClose }: { item: SupportItem; onClose: () => void }) {
  return (
    <FormCard title={item.topic} onClose={onClose}>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
        <dt className="text-muted">From</dt>
        <dd className="break-words font-semibold">
          {item.name} · {item.email}
        </dd>
        <dt className="text-muted">Received</dt>
        <dd>{formatDay(item.createdAt)}</dd>
      </dl>
      <p className="max-h-[40dvh] overflow-y-auto whitespace-pre-wrap break-words rounded-lg bg-mist p-3 text-sm leading-6">{item.message}</p>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" size="form" onClick={onClose}>
          Close
        </Button>
        <a href={replyHref(item)} className={buttonClasses({ variant: "brand", size: "form" })}>
          Reply by email
        </a>
      </div>
    </FormCard>
  );
}

export function SupportScreen({ initial }: { initial: SupportPage }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<SupportStatusFilter>("new");
  const [page, setPage] = useState(1);
  const [reading, setReading] = useState<SupportItem | null>(null);
  const [note, setNote] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const searchId = useId();
  const { data, loading, error } = useServerPage(initial, { query, status, page }, supportPageAction);
  const change = (apply: () => void) => {
    apply();
    setPage(1);
    setNote(null);
  };

  async function move(item: SupportItem, next: SupportStatus) {
    setNote(null);
    const result = await setSupportStatusAction({ id: item.id, status: next }).catch(() => null);
    setNote(result?.ok ? { tone: "ok", text: result.message ?? "Done." } : { tone: "error", text: result?.ok === false ? result.error : "The request did not finish. Please try again." });
    router.refresh();
  }

  const menu = (item: SupportItem): RowActionMenuItem[] => [
    { label: "Read message", onClick: () => setReading(item) },
    { label: "Reply by email", href: replyHref(item) },
    { label: "Mark as answered", tone: "success", onClick: () => void move(item, "answered"), disabled: item.status === "answered" },
    { label: "Move back to New", onClick: () => void move(item, "new"), disabled: item.status === "new" },
    { label: "Archive", tone: "danger", dividerBefore: true, onClick: () => void move(item, "archived"), disabled: item.status === "archived" },
  ];

  return (
    <PageContent>
      <PageHeading eyebrow="SUPPORT" title="Support inbox" description="Messages from the contact form. Reply by email, then mark them answered." />

      <Surface className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Icon name="letter" className="size-[18px] text-glyph" />
            <h2 className="text-base font-semibold leading-[23px] text-body">Messages</h2>
            <span className="rounded-full bg-wash px-2.5 py-1 text-xs font-semibold leading-4 text-body">{data.total.toLocaleString()}</span>
          </div>
          <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
            <label htmlFor={searchId} className="sr-only">
              Search messages
            </label>
            <SearchField id={searchId} value={query} onChange={(event) => change(() => setQuery(event.target.value))} placeholder="Name, email or message" className="sm:w-[280px]" />
            <Select label="Filter by status" labelClassName="sr-only" value={status} onChange={(value) => change(() => setStatus(value))} options={statusOptions} className="w-full sm:w-[180px]" />
          </div>
        </div>

        {error || note ? (
          <p role={note?.tone === "ok" ? "status" : "alert"} className={cn("rounded-lg p-3 text-sm", error || note?.tone === "error" ? "bg-danger-bg text-danger-dark" : "bg-wash text-success")}>
            {error ?? note?.text}
          </p>
        ) : null}

        <div className={cn("hidden border-b border-hairline px-1 text-xs leading-4 text-subtle md:grid md:items-center md:gap-4", grid)}>
          <span className="py-3">From</span>
          <span className="py-3">Topic</span>
          <span className="py-3">Message</span>
          <span className="py-3">Received</span>
          <span className="py-3">Status</span>
          <span className="py-3 text-right">
            <span className="sr-only">Action</span>
          </span>
        </div>

        {data.rows.length === 0 ? (
          <div role="status">
            <EmptyState compact title={status === "new" && !query ? "No new messages" : "No messages"} description={status === "new" && !query ? "Contact form messages show up here." : "No messages match your filters."} />
          </div>
        ) : (
          <ul aria-busy={loading} className={cn("flex flex-col", loading && "opacity-60")}>
            {data.rows.map((item) => (
              <li key={item.id} className="border-b border-hairline py-3 text-sm leading-5 last:border-b-0 md:border-b-0 md:border-t md:first:border-t-0">
                <div className={cn("flex flex-col gap-1.5 px-1 md:grid md:items-center md:gap-4", grid)}>
                  <Cell className="max-md:pb-1.5">
                    <span className="block truncate font-semibold">{item.name}</span>
                    <span className="block truncate text-xs text-muted">{item.email}</span>
                  </Cell>
                  <Cell label="Topic">
                    <span className="block truncate">{item.topic}</span>
                  </Cell>
                  <Cell label="Message">
                    <span className="line-clamp-2 break-words">{item.message}</span>
                  </Cell>
                  <Cell label="Received">{formatDay(item.createdAt)}</Cell>
                  <Cell label="Status">
                    <StatusPill tone={tones[item.status]}>{statusLabels[item.status]}</StatusPill>
                  </Cell>
                  <RowActions label={`Actions for the message from ${item.name}`} items={menu(item)} />
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-xs leading-4 text-subtle">
            Showing {data.rows.length} of {data.total.toLocaleString()}
            {loading ? (
              <span role="status" className="flex items-center">
                <Spinner className="size-4 text-burnt" />
                <span className="sr-only">Loading…</span>
              </span>
            ) : null}
          </p>
          <Pager page={data.page} pages={data.pages} disabled={loading} onPage={setPage} />
        </div>
      </Surface>

      <Modal {...adminDialog} open={reading !== null} onClose={() => setReading(null)} size="wide">
        {reading ? <MessageDialog item={reading} onClose={() => setReading(null)} /> : null}
      </Modal>
    </PageContent>
  );
}
