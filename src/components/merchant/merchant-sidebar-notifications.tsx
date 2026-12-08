import { useEffect, useState, useSyncExternalStore } from "react";
import type { JSX } from "react";
import Link from "next/link";
import { SidebarNotifications } from "@/components/ui/sidebar-notifications";
import {
  loadMerchantAppointmentNotificationsAction,
  markMerchantAppointmentNotificationsReadAction,
} from "@/app/actions/appointment-notifications";
import { dashboardDetailHref } from "@/lib/merchant/dashboard-detail-links";
import { demoNotifications, demoWorkspaceSlug } from "./merchant-notification-records";
import type { WorkspaceNotification } from "./merchant-notification-records";

const readKey = "fides:bella-vita:mock-notifications:read";
const readEvent = "fides:mock-notifications:read";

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
  const readIds = readStatus?.split(",") ?? [];
  const [appointmentAlerts, setAppointmentAlerts] = useState<readonly WorkspaceNotification[]>([]);

  useEffect(() => {
    if (!workspace) return;
    let active = true;
    void loadMerchantAppointmentNotificationsAction({ slug: workspace }).then((result) => {
      if (!active) return;
      if (result.ok) {
        setAppointmentAlerts(result.value);
      } else {
        console.error("[notifications] Could not load appointment notifications:", result.error);
      }
    }).catch((error: unknown) => {
      if (active) console.error("[notifications] Could not load appointment notifications:", error);
    });
    return () => {
      active = false;
    };
  }, [workspace]);

  const liveIds = new Set(appointmentAlerts.map((alert) => alert.id));
  const demoAlerts = workspace === demoWorkspaceSlug
    ? demoNotifications
      .filter((alert) => alert.kind !== "payment" || canViewPayments)
      .map((alert) => ({ ...alert, unread: alert.unread && !readIds.includes(alert.id) }))
    : [];
  const alerts = [...appointmentAlerts, ...demoAlerts].sort(
    (left, right) => Date.parse(right.timestamp) - Date.parse(left.timestamp),
  );

  async function markAlertsRead(ids: readonly string[]): Promise<void> {
    const liveNotificationIds = ids.filter((id) => liveIds.has(id));
    const demoNotificationIds = ids.filter((id) => !liveIds.has(id));

    if (demoNotificationIds.length > 0) markRead(demoNotificationIds);
    if (liveNotificationIds.length === 0) return;

    const result = await markMerchantAppointmentNotificationsReadAction({
      slug: workspace,
      notificationIds: liveNotificationIds,
    });
    if (result.ok) {
      setAppointmentAlerts((current) => current.map((alert) =>
        liveNotificationIds.includes(alert.id) ? { ...alert, unread: false } : alert,
      ));
    } else {
      console.error("[notifications] Could not mark appointment notifications as read:", result.error);
    }
  }

  return (
    <SidebarNotifications alerts={alerts} showCount={readStatus !== null} compact={compact}
      onMarkAll={() => void markAlertsRead(alerts.filter((alert) => alert.unread).map((alert) => alert.id))}
      renderAlert={(alert, { body, className, close }) => (
        <Link href={dashboardDetailHref(dashboardPath, alert.kind, alert.recordId)} prefetch={false}
          onClick={() => {
            if (alert.unread) void markAlertsRead([alert.id]);
            close();
          }}
          onNavigate={onNavigate}
          className={className}>
          {body}
        </Link>
      )}
    />
  );
}
