import { useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import type { JSX } from "react";
import Link from "next/link";
import { Icon } from "@/components/admin/icon";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { MANILA_TIMEZONE } from "@/lib/date-utils";
import { cn } from "@/lib/utils";
import styles from "./merchant-sidebar-notifications.module.css";

const demoWorkspace = "bella-vita";
const readKey = "fides:bella-vita:mock-notifications:read";
const readEvent = "fides:mock-notifications:read";
const desktopQuery = "(min-width: 64rem)";
const filters = ["All", "Unread"] as const;

const demoNotifications = [
  {
    id: "online-booking",
    title: "New Online Booking",
    description: "Bea Flores requested Wellness massage for 10:30 AM",
    timestamp: "2026-11-30T01:15:00Z",
    destination: "appointments",
    icon: "calendar",
    unread: true,
  },
  {
    id: "checked-in",
    title: "Customer Checked In",
    description: "Ana Reyes checked in via QR code for Signature haircut",
    timestamp: "2026-11-30T01:05:00Z",
    destination: "appointments",
    icon: "qr-code",
    unread: true,
  },
  {
    id: "payment",
    title: "Payment Recorded",
    description: "₱1,450 received via GCash for Carlo Dela Cruz",
    timestamp: "2026-11-30T00:48:00Z",
    destination: "payments",
    icon: "card",
    unread: true,
  },
  {
    id: "rescheduled",
    title: "Booking Rescheduled",
    description: "Sofia Cruz moved Hair color to tomorrow, 2:00 PM",
    timestamp: "2026-11-29T08:20:00Z",
    destination: "appointments",
    icon: "clock",
    unread: false,
  },
] as const;

const manilaTimestamp = new Intl.DateTimeFormat("en-US", {
  timeZone: MANILA_TIMEZONE,
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

const panelClasses = "w-[min(360px,calc(100vw-2rem))] max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain rounded-xl border border-hairline bg-white p-0 text-ink shadow-popover";

let readFallback = "";

function readSnapshot(): string {
  try {
    return window.sessionStorage.getItem(readKey) ?? readFallback;
  } catch {
    return readFallback;
  }
}

function subscribeToReadStatus(onChange: () => void): () => void {
  window.addEventListener(readEvent, onChange);
  return () => window.removeEventListener(readEvent, onChange);
}

function markRead(ids: readonly string[]): void {
  readFallback = [...new Set([...readSnapshot().split(",").filter(Boolean), ...ids])].join(",");
  try {
    window.sessionStorage.setItem(readKey, readFallback);
  } catch {
    // keep read status during navigation when storage is unavailable
  }
  window.dispatchEvent(new Event(readEvent));
}

type Notification = Omit<(typeof demoNotifications)[number], "unread"> & { unread: boolean };
type NotificationFilter = (typeof filters)[number];

function NotificationsContent({
  titleId,
  close,
  dashboardPath,
  unread,
  visibleAlerts,
  filter,
  setFilter,
  onNavigate,
}: {
  titleId: string;
  close: () => void;
  dashboardPath: string;
  unread: readonly Notification[];
  visibleAlerts: readonly Notification[];
  filter: NotificationFilter;
  setFilter: (filter: NotificationFilter) => void;
  onNavigate: () => void;
}): JSX.Element {
  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-x-2 px-4 pt-3">
        <h2 id={titleId} className="text-base font-semibold">Notifications</h2>
        <div className="flex items-center gap-1">
          <Button variant="ghost" className="px-2 text-xs font-semibold text-burnt-dark!" disabled={unread.length === 0}
            onClick={() => markRead(unread.map((alert) => alert.id))}>
            Mark all as read
          </Button>
          <Button variant="ghost" className="size-10 p-0! text-muted" aria-label="Close notifications" onClick={close}>
            <Icon name="close" className="size-4" />
          </Button>
        </div>
      </header>
      <div className="flex gap-2 border-b border-hairline px-4 pb-3">
        {filters.map((option) => (
          <Button key={option} variant="ghost" aria-pressed={filter === option} onClick={() => setFilter(option)}
            className="rounded-full px-3 text-xs font-semibold text-muted aria-pressed:bg-blush aria-pressed:text-burnt-dark aria-pressed:hover:bg-blush">
            {option}
          </Button>
        ))}
      </div>
      {visibleAlerts.length > 0 ? (
        <ul className="divide-y divide-hairline">
          {visibleAlerts.map((alert) => (
            <li key={alert.id}>
              <Link href={`${dashboardPath}/${alert.destination}`} prefetch={false}
                onClick={() => {
                  if (alert.unread) markRead([alert.id]);
                  close();
                }}
                onNavigate={onNavigate}
                className="flex items-start gap-3 px-4 py-3 hover:bg-mist focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-burnt">
                <span className={cn("grid size-9 shrink-0 place-items-center rounded-full",
                  alert.unread ? "bg-blush text-burnt-dark" : "bg-mist text-muted")}>
                  <Icon name={alert.icon} className="size-[18px]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{alert.title}</span>
                  <span className="mt-0.5 block text-xs leading-5 text-body">{alert.description}</span>
                  <time dateTime={alert.timestamp} className="mt-1 block text-xs text-muted">
                    {manilaTimestamp.format(new Date(alert.timestamp))} Manila
                  </time>
                </span>
                <span className="mt-1.5 grid size-3 shrink-0 place-items-center">
                  {alert.unread && <>
                    <span className="size-2 rounded-full bg-burnt" aria-hidden="true" />
                    <span className="sr-only">Unread</span>
                  </>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div role="status" className="flex flex-col items-center gap-2 px-4 py-9 text-center">
          <span className="grid size-10 place-items-center rounded-full bg-mist text-muted">
            <Icon name={filter === "Unread" ? "check" : "bell"} className="size-5" />
          </span>
          <p className="text-sm font-semibold">{filter === "Unread" ? "You’re all caught up" : "No notifications yet"}</p>
        </div>
      )}
    </>
  );
}

export function MerchantSidebarNotifications({
  dashboardPath,
  workspace,
  canViewPayments,
  onNavigate,
}: {
  dashboardPath: string;
  workspace: string;
  canViewPayments: boolean;
  onNavigate: () => void;
}): JSX.Element {
  const id = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [filter, setFilter] = useState<NotificationFilter>("All");
  const readStatus = useSyncExternalStore(subscribeToReadStatus, readSnapshot, () => null);
  const readIds = readStatus?.split(",") ?? [];
  const alerts = workspace === demoWorkspace
    ? demoNotifications
      .filter((alert) => alert.destination !== "payments" || canViewPayments)
      .map((alert) => ({ ...alert, unread: alert.unread && !readIds.includes(alert.id) }))
    : [];
  const unread = alerts.filter((alert) => alert.unread);
  const visibleAlerts = filter === "Unread" ? unread : alerts;
  const contentProps = { dashboardPath, unread, visibleAlerts, filter, setFilter, onNavigate };

  useLayoutEffect(() => {
    const trigger = triggerRef.current;
    const panel = panelRef.current;
    if (!popoverOpen || !trigger || !panel) return;

    const sidebar = trigger.closest("aside");
    const position = () => {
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
    const closeOnDesktop = () => {
      if (desktop.matches) setModalOpen(false);
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, [modalOpen]);

  function closePopover(): void {
    panelRef.current?.hidePopover();
    triggerRef.current?.focus();
  }

  return (
    <>
      <Button ref={triggerRef} variant="ghost" popoverTarget={id} aria-haspopup="dialog" aria-expanded={popoverOpen || modalOpen}
        className="w-full justify-start gap-3 rounded-[9px] px-3 text-sm font-semibold text-body aria-expanded:bg-mist aria-expanded:text-burnt-dark"
        onClick={(event) => {
          if (!window.matchMedia(desktopQuery).matches) {
            event.preventDefault();
            setModalOpen(true);
          }
        }}>
        <Icon name="bell" className="size-5" />
        <span>Notifications</span>
        {readStatus !== null && unread.length > 0 && (
          <span className="ml-auto inline-flex min-w-6 items-center justify-center rounded-full bg-blush px-1.5 py-0.5 text-xs font-semibold text-burnt-dark">
            {unread.length}<span className="sr-only"> unread</span>
          </span>
        )}
      </Button>
      <div ref={panelRef} id={id} popover="auto" role="dialog" aria-labelledby={`${id}-desktop-title`}
        onToggle={(event) => setPopoverOpen(event.newState === "open")}
        className={cn(panelClasses, styles.panel, "fixed inset-auto z-50 m-0 max-lg:hidden")}>
        <NotificationsContent {...contentProps} titleId={`${id}-desktop-title`} close={closePopover} />
      </div>
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} labelledBy={`${id}-mobile-title`}
        unstyled closeOnBackdrop className={cn(panelClasses, styles.panel, styles.modal)}>
        <NotificationsContent {...contentProps} titleId={`${id}-mobile-title`} close={() => setModalOpen(false)} />
      </Modal>
    </>
  );
}
