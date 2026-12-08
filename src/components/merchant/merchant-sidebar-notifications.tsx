import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { JSX } from "react";
import Link from "next/link";
import {
  listInquiryNotificationsAction,
  markInquiryNotificationsReadAction,
} from "@/app/actions/inquiries";
import { SidebarNotifications } from "@/components/ui/sidebar-notifications";
import { dashboardDetailHref } from "@/lib/merchant/dashboard-detail-links";
import {
  demoNotifications,
  demoWorkspaceSlug,
  type WorkspaceNotification,
} from "./merchant-notification-records";

const readKey = "fides:bella-vita:mock-notifications:read";
const readEvent = "fides:mock-notifications:read";

let readFallback = "";

type LiveAlertEntry = {
  loaded: boolean;
  alerts: readonly WorkspaceNotification[];
};

const EMPTY_ALERTS: readonly WorkspaceNotification[] = [];
const liveStore = new Map<string, LiveAlertEntry>();
const liveInflight = new Set<string>();
const liveListeners = new Set<() => void>();
let liveVersion = 0;

function emitLive(): void {
  liveVersion += 1;
  for (const listener of liveListeners) listener();
}

function subscribeLive(listener: () => void): () => void {
  liveListeners.add(listener);
  return () => {
    liveListeners.delete(listener);
  };
}

function getLiveVersion(): number {
  return liveVersion;
}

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

function markDemoRead(ids: readonly string[]): void {
  if (ids.length === 0) return;
  readFallback = [...new Set([...readSnapshot().split(",").filter(Boolean), ...ids])].join(",");
  try {
    window.sessionStorage.setItem(readKey, readFallback);
  } catch {
    // keep read status during navigation when storage is unavailable
  }
  window.dispatchEvent(new Event(readEvent));
}

function markLiveRead(workspace: string, ids?: readonly string[]): void {
  const entry = liveStore.get(workspace);
  if (!entry) return;
  const idSet = ids ? new Set(ids) : null;
  liveStore.set(workspace, {
    loaded: true,
    alerts: entry.alerts.map((alert) =>
      !idSet || idSet.has(alert.id) ? { ...alert, unread: false } : alert
    ),
  });
  emitLive();
  void markInquiryNotificationsReadAction({
    slug: workspace,
    ...(ids && ids.length > 0 ? { notificationIds: [...ids] } : {}),
  }).catch(() => undefined);
}

/** keeps the sidebar bell in sync when an inquiry is opened from the inbox table */
export function markInquiryNotificationSeen(workspace: string, inquiryId: string): void {
  const entry = liveStore.get(workspace);
  if (!entry) return;
  let changed = false;
  const alerts = entry.alerts.map((alert) => {
    if (alert.kind === "inquiry" && alert.recordId === inquiryId && alert.unread) {
      changed = true;
      return { ...alert, unread: false };
    }
    return alert;
  });
  if (!changed) return;
  liveStore.set(workspace, { loaded: true, alerts });
  emitLive();
}

export function MerchantSidebarNotifications({
  dashboardPath,
  workspace,
  canViewPayments,
  onNavigate,
  compact = false,
}: {
  dashboardPath: string;
  workspace: string;
  canViewPayments: boolean;
  onNavigate: () => void;
  /** a bell on its own for the phone header, instead of the sidebar row */
  compact?: boolean;
}): JSX.Element {
  const readStatus = useSyncExternalStore(subscribeToReadStatus, readSnapshot, () => null);
  const version = useSyncExternalStore(subscribeLive, getLiveVersion, () => 0);

  useEffect(() => {
    if (!workspace || liveStore.get(workspace)?.loaded || liveInflight.has(workspace)) return;
    liveInflight.add(workspace);
    void listInquiryNotificationsAction({ slug: workspace })
      .then((result) => {
        const items: WorkspaceNotification[] = result.ok
          ? result.value.map((item) => ({
              id: item.id,
              title: item.title,
              description: item.description,
              timestamp: item.timestamp,
              kind: "inquiry",
              recordId: item.inquiryId,
              icon: "letter",
              unread: item.unread,
            }))
          : [];
        liveStore.set(workspace, { loaded: true, alerts: items });
        emitLive();
      })
      .catch(() => {
        liveStore.set(workspace, { loaded: true, alerts: EMPTY_ALERTS });
        emitLive();
      })
      .finally(() => {
        liveInflight.delete(workspace);
      });
  }, [workspace]);

  const liveEntry = useMemo(() => {
    void version;
    return liveStore.get(workspace);
  }, [version, workspace]);

  const liveAlerts = liveEntry?.alerts ?? EMPTY_ALERTS;
  const liveIds = useMemo(() => new Set(liveAlerts.map((alert) => alert.id)), [liveAlerts]);
  const readIds = readStatus?.split(",") ?? [];
  const demoAlerts = workspace === demoWorkspaceSlug
    ? demoNotifications
        .filter((alert) => alert.kind !== "inquiry" && (alert.kind !== "payment" || canViewPayments))
        .map((alert) => ({ ...alert, unread: alert.unread && !readIds.includes(alert.id) }))
    : [];

  const alerts = [...liveAlerts, ...demoAlerts].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  return (
    <SidebarNotifications
      alerts={alerts}
      showCount={readStatus !== null || Boolean(liveEntry?.loaded)}
      compact={compact}
      onMarkAll={() => {
        const unreadLive = liveAlerts.filter((alert) => alert.unread);
        if (unreadLive.length > 0) markLiveRead(workspace);
        markDemoRead(demoAlerts.filter((alert) => alert.unread).map((alert) => alert.id));
      }}
      renderAlert={(alert, { body, className, close }) => (
        <Link
          href={dashboardDetailHref(dashboardPath, alert.kind, alert.recordId)}
          prefetch={false}
          onClick={() => {
            if (alert.unread) {
              if (liveIds.has(alert.id)) markLiveRead(workspace, [alert.id]);
              else markDemoRead([alert.id]);
            }
            close();
          }}
          onNavigate={onNavigate}
          className={className}
        >
          {body}
        </Link>
      )}
    />
  );
}
