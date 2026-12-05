import { useSyncExternalStore } from "react";
import type { JSX } from "react";
import Link from "next/link";
import { SidebarNotifications } from "@/components/ui/sidebar-notifications";
import { dashboardDetailHref } from "@/lib/merchant/dashboard-detail-links";
import { demoNotifications, demoWorkspaceSlug } from "./merchant-notification-records";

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
  const alerts = workspace === demoWorkspaceSlug
    ? demoNotifications
      .filter((alert) => alert.kind !== "payment" || canViewPayments)
      .map((alert) => ({ ...alert, unread: alert.unread && !readIds.includes(alert.id) }))
    : [];

  return (
    <SidebarNotifications alerts={alerts} showCount={readStatus !== null} compact={compact}
      onMarkAll={() => markRead(alerts.filter((alert) => alert.unread).map((alert) => alert.id))}
      renderAlert={(alert, { body, className, close }) => (
        <Link href={dashboardDetailHref(dashboardPath, alert.kind, alert.recordId)} prefetch={false}
          onClick={() => {
            if (alert.unread) markRead([alert.id]);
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
