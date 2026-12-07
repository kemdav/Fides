"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { JSX, ReactNode } from "react";
import { loadInboxAction, markAllNotificationsReadAction, markNotificationReadAction } from "@/app/actions/notifications";
import type { InboxItem } from "@/features/user-notifications/model";
import { MAX_LOADED, PAGE_SIZE } from "@/features/user-notifications/schema";
import type { Audience } from "@/features/user-notifications/schema";
import type { InboxPage } from "@/features/user-notifications/service";
import { createClient } from "@/lib/supabase/client";
import { InquiryNoticeDialog } from "./inquiry-notice-dialog";
import { NotificationSettingsDialog } from "./notification-settings-dialog";

/** a safety net for when the live connection is not available */
const REFRESH_MS = 60_000;

type InboxState =
  | { status: "loading" | "signed-out" | "error" }
  | ({ status: "ready" } & InboxPage);

type InboxContextValue = {
  slug: string;
  audience: Audience;
  state: InboxState;
  items: readonly InboxItem[];
  unread: number;
  /** why the last change did not go through */
  problem: string | null;
  refresh: () => void;
  /** older notifications can still be loaded */
  hasMore: boolean;
  loadMore: () => void;
  markRead: (id: string) => void;
  markAll: () => void;
  openInquiry: (inquiryId: string) => void;
  openSettings: () => void;
};

const InboxContext = createContext<InboxContextValue | null>(null);

/** null on a screen with no business behind it, such as the standalone settings preview */
export function useOptionalInbox(): InboxContextValue | null {
  return useContext(InboxContext);
}

export function useInbox(): InboxContextValue {
  const inbox = useContext(InboxContext);
  if (!inbox) throw new Error("The notification inbox is missing");
  return inbox;
}

export function InboxProvider({ slug, audience, children }: { slug: string; audience: Audience; children: ReactNode }): JSX.Element {
  const [state, setState] = useState<InboxState>({ status: "loading" });
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [version, setVersion] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);
  const [inquiryId, setInquiryId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const latest = useRef(0);

  const refresh = useCallback(() => setVersion((current) => current + 1), []);

  useEffect(() => {
    const request = ++latest.current;
    const apply = (next: (current: InboxState) => InboxState): void => {
      if (request === latest.current) setState(next);
    };
    // keep what is on screen when a later refresh fails
    const unavailable = (current: InboxState): InboxState => (current.status === "ready" ? current : { status: "error" });
    loadInboxAction({ slug, audience, limit })
      .then((result) => {
        if (result.ok) apply(() => ({ status: "ready", ...result.value }));
        else if (result.code === "UNAUTHENTICATED") apply(() => ({ status: "signed-out" }));
        else apply(unavailable);
      })
      .catch(() => apply(unavailable));
  }, [slug, audience, limit, version]);

  const userId = state.status === "ready" ? state.userId : null;
  const signedOut = state.status === "signed-out";

  useEffect(() => {
    if (signedOut) return;
    const onVisible = (): void => {
      if (document.visibilityState === "visible") refresh();
    };
    const timer = window.setInterval(onVisible, REFRESH_MS);
    window.addEventListener("focus", onVisible);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onVisible);
    };
  }, [signedOut, refresh]);

  useEffect(() => {
    if (!userId) return;
    const client = createClient();
    let channel: ReturnType<typeof client.channel> | null = null;
    let closed = false;
    // the socket must carry this person's token before joining, or row security sends nothing
    void client.realtime
      .setAuth()
      .then(() => {
        if (closed) return;
        channel = client
          .channel(`notifications:${audience}:${userId}`)
          .on("postgres_changes", { event: "*", schema: "public", table: "notifications", filter: `recipient_id=eq.${userId}` }, refresh)
          .subscribe();
      })
      .catch(() => null);
    return () => {
      closed = true;
      if (channel) void client.removeChannel(channel);
    };
  }, [userId, audience, refresh]);

  /** shows the change at once, then confirms it with the server */
  function change(ids: (item: InboxItem) => boolean, unread: (current: number) => number, send: () => Promise<{ ok: boolean }>): void {
    setProblem(null);
    setState((current) =>
      current.status === "ready"
        ? { ...current, unread: unread(current.unread), items: current.items.map((item) => (ids(item) ? { ...item, unread: false } : item)) }
        : current,
    );
    send()
      .then((result) => result.ok)
      .catch(() => false)
      .then((saved) => {
        if (!saved) setProblem("That could not be saved. Please try again.");
        refresh();
      })
      .catch(() => null);
  }

  const items = state.status === "ready" ? state.items : [];

  function markRead(id: string): void {
    if (!items.some((item) => item.id === id && item.unread)) return;
    change((item) => item.id === id, (current) => Math.max(0, current - 1), () => markNotificationReadAction({ slug, audience, id }));
  }

  function markAll(): void {
    change(() => true, () => 0, () => markAllNotificationsReadAction({ slug, audience }));
  }

  const value: InboxContextValue = {
    slug,
    audience,
    state,
    items,
    unread: state.status === "ready" ? state.unread : 0,
    problem,
    refresh,
    hasMore: state.status === "ready" && state.hasMore && items.length < MAX_LOADED,
    loadMore: () => setLimit((current) => Math.min(current + PAGE_SIZE, MAX_LOADED)),
    markRead,
    markAll,
    openInquiry: setInquiryId,
    openSettings: () => setSettingsOpen(true),
  };

  return (
    <InboxContext.Provider value={value}>
      {children}
      {inquiryId && <InquiryNoticeDialog key={inquiryId} slug={slug} inquiryId={inquiryId} onClose={() => setInquiryId(null)} />}
      {settingsOpen && <NotificationSettingsDialog slug={slug} audience={audience} onClose={() => setSettingsOpen(false)} />}
    </InboxContext.Provider>
  );
}
