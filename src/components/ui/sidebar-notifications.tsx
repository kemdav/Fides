"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import type { JSX, ReactNode } from "react";
import { Icon } from "@/components/admin/icon";
import type { IconName } from "@/components/admin/icon";
import { MANILA_TIMEZONE } from "@/lib/date-utils";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { Modal } from "./modal";
import { UnreadCountBadge } from "./unread-count-badge";
import styles from "./sidebar-notifications.module.css";

const desktopQuery = "(min-width: 64rem)";
const filters = ["All", "Unread"] as const;
const alertRowClasses = "flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-mist focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus";
const panelClasses = "w-[min(360px,calc(100vw-2rem))] max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain rounded-xl border border-hairline bg-white p-0 text-ink shadow-popover";
const manilaTimestamp = new Intl.DateTimeFormat("en-US", {
  timeZone: MANILA_TIMEZONE,
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

export type SidebarAlert = {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  icon: IconName;
  unread: boolean;
};

type SidebarNotificationsProps<Alert extends SidebarAlert> = {
  alerts: readonly Alert[];
  /** the full unread total, which can exceed the alerts loaded here */
  unreadCount: number;
  /** a short line about loading or saving */
  note?: string | null;
  emptyTitle?: string;
  footer?: (close: () => void) => ReactNode;
  /** shows a settings button in the panel header */
  onSettings?: () => void;
  compact?: boolean;
  onMarkAll: () => void;
  renderAlert: (alert: Alert, options: { className: string; body: ReactNode; close: () => void }) => ReactNode;
};

export function SidebarNotifications<Alert extends SidebarAlert>({
  alerts, unreadCount, note, emptyTitle, footer, onSettings, compact = false, onMarkAll, renderAlert,
}: SidebarNotificationsProps<Alert>): JSX.Element {
  const id = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [filter, setFilter] = useState<(typeof filters)[number]>("All");
  const showUnreadCount = unreadCount > 0;
  const visibleAlerts = filter === "Unread" ? alerts.filter((alert) => alert.unread) : alerts;

  useLayoutEffect(() => {
    const trigger = triggerRef.current;
    const panel = panelRef.current;
    if (!popoverOpen || !trigger || !panel) return;

    const sidebar = trigger.closest("aside");
    const position = (): void => {
      if (!window.matchMedia(desktopQuery).matches) {
        panel.hidePopover();
        return;
      }
      const anchor = trigger.getBoundingClientRect();
      const sidebarRight = sidebar?.getBoundingClientRect().right ?? anchor.right;
      const inset = 8;
      const bottom = Math.min(anchor.bottom, document.documentElement.clientHeight - inset);
      panel.style.left = `${sidebarRight + 12}px`;
      panel.style.top = `${Math.max(inset, bottom - panel.offsetHeight)}px`;
      panel.dataset.positioned = "";
    };

    position();
    const observer = new ResizeObserver(position);
    observer.observe(panel);
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
      delete panel.dataset.positioned;
    };
  }, [popoverOpen]);

  useLayoutEffect(() => {
    if (!modalOpen) return;
    const desktop = window.matchMedia(desktopQuery);
    const closeOnDesktop = (): void => {
      if (desktop.matches) setModalOpen(false);
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, [modalOpen]);

  function closePopover(): void {
    panelRef.current?.hidePopover();
    triggerRef.current?.focus();
  }

  function closeModal(): void {
    setModalOpen(false);
  }

  const inbox = { unreadCount, note, emptyTitle, footer, onSettings, visibleAlerts, filter, setFilter, onMarkAll, renderAlert };

  return (
    <>
      <Button ref={triggerRef} variant="ghost" popoverTarget={id} aria-haspopup="dialog" aria-expanded={popoverOpen || modalOpen}
        aria-label={compact ? (showUnreadCount ? `Notifications, ${unreadCount} unread` : "Notifications") : undefined}
        className={compact
          ? "relative size-11 shrink-0 rounded-lg p-0! text-burnt aria-expanded:bg-mist"
          : "w-full justify-start gap-3 rounded-[9px] px-3 text-sm font-semibold text-body aria-expanded:bg-mist aria-expanded:text-ink"}
        onClick={(event) => {
          if (!window.matchMedia(desktopQuery).matches) {
            event.preventDefault();
            setModalOpen(true);
          }
        }}>
        <Icon name="bell" weight={compact ? "fill" : "regular"} className="size-5" />
        {!compact && <span>Notifications</span>}
        {compact && showUnreadCount && (
          <span aria-hidden="true" className="absolute right-1.5 top-1.5 grid min-w-4 place-items-center rounded-full bg-burnt px-1 text-xs font-semibold leading-4 text-on-burnt">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
        {!compact && showUnreadCount && (
          <UnreadCountBadge count={unreadCount} />
        )}
      </Button>
      <div ref={panelRef} id={id} popover="auto" role="dialog" aria-labelledby={`${id}-desktop-title`}
        onToggle={(event) => setPopoverOpen(event.newState === "open")}
        className={cn(panelClasses, styles.panel, "fixed inset-auto z-50 m-0 max-lg:hidden")}>
        <NotificationContent {...inbox} titleId={`${id}-desktop-title`} close={closePopover} />
      </div>
      <Modal open={modalOpen} onClose={closeModal} labelledBy={`${id}-mobile-title`} unstyled closeOnBackdrop
        className={cn(panelClasses, styles.panel, styles.modal)}>
        <NotificationContent {...inbox} titleId={`${id}-mobile-title`} close={closeModal} />
      </Modal>
    </>
  );
}

type NotificationContentProps<Alert extends SidebarAlert> = Pick<SidebarNotificationsProps<Alert>, "onMarkAll" | "renderAlert" | "unreadCount" | "note" | "emptyTitle" | "footer" | "onSettings"> & {
  titleId: string;
  close: () => void;
  visibleAlerts: readonly Alert[];
  filter: (typeof filters)[number];
  setFilter: (filter: (typeof filters)[number]) => void;
};

function NotificationContent<Alert extends SidebarAlert>({
  titleId, close, unreadCount, note, emptyTitle, footer, onSettings, visibleAlerts, filter, setFilter, onMarkAll, renderAlert,
}: NotificationContentProps<Alert>): JSX.Element {
  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-x-2 px-4 pt-3">
        <h2 id={titleId} className="text-base font-semibold">Notifications</h2>
        <div className="flex items-center gap-1">
          <Button variant="ghost" className="px-2 text-xs font-semibold text-ink!" disabled={unreadCount === 0} onClick={onMarkAll}>
            Mark all as read
          </Button>
          {onSettings && (
            <Button variant="ghost" className="size-10 p-0! text-muted" aria-label="Notification settings" onClick={() => {
              close();
              onSettings();
            }}>
              <Icon name="settings" className="size-4" />
            </Button>
          )}
          <Button variant="ghost" className="size-10 p-0! text-muted" aria-label="Close notifications" onClick={close}>
            <Icon name="close" className="size-4" />
          </Button>
        </div>
      </header>
      <div className="flex gap-2 border-b border-hairline px-4 pb-3" role="group" aria-label="Filter notifications">
        {filters.map((option) => (
          <Button key={option} variant="ghost" aria-pressed={filter === option} onClick={() => setFilter(option)}
            className="rounded-full px-3 text-xs font-semibold text-muted aria-pressed:bg-brand-tint aria-pressed:text-burnt aria-pressed:hover:bg-brand-tint">
            {option}
          </Button>
        ))}
      </div>
      {note && <p role="status" className="px-4 py-2 text-xs text-muted">{note}</p>}
      {visibleAlerts.length ? (
        <ul className="divide-y divide-hairline">
          {visibleAlerts.map((alert) => (
            <li key={alert.id}>
              {renderAlert(alert, {
                className: alertRowClasses,
                body: <AlertContent alert={alert} />,
                close,
              })}
            </li>
          ))}
        </ul>
      ) : (
        <div role="status" className="flex flex-col items-center gap-2 px-4 py-9 text-center">
          <span className="grid size-10 place-items-center rounded-full bg-mist text-muted">
            <Icon name={filter === "Unread" ? "check" : "bell"} className="size-5" />
          </span>
          <p className="text-sm font-semibold">{emptyTitle ?? (filter === "Unread" ? "You’re all caught up" : "No notifications yet")}</p>
        </div>
      )}
      {footer && <div className="border-t border-hairline p-2">{footer(close)}</div>}
    </>
  );
}

function AlertContent({ alert }: { alert: SidebarAlert }): JSX.Element {
  return (
    <>
      <span className={cn("grid size-9 shrink-0 place-items-center rounded-full", alert.unread ? "bg-brand-tint text-burnt" : "bg-mist text-muted")}>
        <Icon name={alert.icon} className="size-[18px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{alert.title}</span>
        <span className="mt-0.5 block text-xs leading-5 text-body">{alert.description}</span>
        <time dateTime={alert.timestamp} className="mt-1 block text-xs text-muted">
          {manilaTimestamp.format(new Date(alert.timestamp))} Manila
        </time>
      </span>
      {alert.unread && (
        <span className="mt-1.5 grid size-3 shrink-0 place-items-center">
          <span className="size-2 rounded-full bg-burnt" aria-hidden="true" />
          <span className="sr-only">Unread</span>
        </span>
      )}
    </>
  );
}
