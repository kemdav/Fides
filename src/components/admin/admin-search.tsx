"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { searchAction } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { SearchField } from "@/components/ui/search-field";
import { Spinner } from "@/components/ui/spinner";
import { groupLabels, SEARCH_MIN, type SearchGroup, type SearchHit } from "@/features/search/model";
import { cn } from "@/lib/utils";
import { Icon } from "./icon";

const groupOrder: SearchGroup[] = ["businesses", "applications", "invoices"];

/** one box for businesses, verification submissions and invoices. opens from the sidebar, the phone header or Ctrl+K */
export function AdminSearch({ variant }: { variant: "row" | "icon" }) {
  const titleId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [state, setState] = useState<{ for: string; hits: SearchHit[]; error: string | null } | null>(null);
  const trimmed = query.trim();
  const ready = trimmed.length >= SEARCH_MIN;
  const current = state?.for === trimmed ? state : null;
  const compact = variant === "icon";

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // the sidebar and the phone header each hold one, so only the one on screen answers
      const showing = (triggerRef.current?.getClientRects().length ?? 0) > 0;
      if (showing && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!open || !ready) return;
    let current = true;
    const timer = window.setTimeout(() => {
      void searchAction({ query: trimmed })
        .then((result) => current && setState({ for: trimmed, hits: result.ok ? result.value : [], error: result.ok ? null : result.error }))
        .catch(() => current && setState({ for: trimmed, hits: [], error: "The search did not finish. Please try again." }));
    }, 250);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [open, ready, trimmed]);

  const close = () => setOpen(false);
  const hits = ready && current ? current.hits : [];

  return (
    <>
      <Button
        ref={triggerRef}
        variant="ghost"
        aria-haspopup="dialog"
        aria-label={compact ? "Search" : undefined}
        onClick={() => setOpen(true)}
        className={cn(compact ? "size-11 shrink-0 rounded-lg p-0! text-burnt" : "w-full justify-start gap-3 rounded-[9px] px-3 text-sm font-semibold text-body")}
      >
        <Icon name="search" weight={compact ? "fill" : "regular"} className="size-5" />
        {compact ? null : <span>Search</span>}
        {compact ? null : <kbd className="ml-auto rounded border border-hairline px-1.5 text-xs font-medium text-subtle">Ctrl K</kbd>}
      </Button>
      <Modal open={open} onClose={close} labelledBy={titleId} closeOnBackdrop unstyled className="w-[min(36rem,calc(100vw-2rem))] self-start rounded-xl border border-hairline bg-white p-4 text-ink shadow-popover max-md:mt-4 md:mt-[12vh]">
        <h2 id={titleId} className="sr-only">
          Search the admin portal
        </h2>
        <SearchField autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Business, owner, reference or invoice" aria-label="Search" className="sm:w-full" />
        <div className="mt-3 max-h-[min(60dvh,28rem)] overflow-y-auto" aria-live="polite">
          {!ready ? (
            <p className="px-1 py-6 text-center text-sm text-muted">Type at least {SEARCH_MIN} characters to search.</p>
          ) : !current ? (
            <div role="status" className="flex items-center justify-center gap-2 px-1 py-6 text-sm text-muted">
              <Spinner className="size-4 text-burnt" />
              Searching…
            </div>
          ) : current.error ? (
            <p role="alert" className="rounded-lg bg-danger-bg p-3 text-sm text-danger-dark">
              {current.error}
            </p>
          ) : hits.length === 0 ? (
            <p className="px-1 py-6 text-center text-sm text-muted">Nothing matches “{trimmed}”.</p>
          ) : (
            groupOrder.map((group) => {
              const inGroup = hits.filter((hit) => hit.group === group);
              return inGroup.length ? (
                <section key={group} className="py-1">
                  <h3 className="px-2 py-1.5 text-xs font-semibold uppercase tracking-wide text-subtle">{groupLabels[group]}</h3>
                  <ul>
                    {inGroup.map((hit) => (
                      <li key={hit.key}>
                        <Link
                          href={hit.href}
                          onClick={close}
                          className="flex min-h-12 flex-col justify-center rounded-lg px-2 py-2 transition-colors hover:bg-mist focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-burnt/40"
                        >
                          <span className="truncate text-sm font-semibold">{hit.title}</span>
                          <span className="truncate text-xs text-muted">{hit.detail}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null;
            })
          )}
        </div>
      </Modal>
    </>
  );
}
