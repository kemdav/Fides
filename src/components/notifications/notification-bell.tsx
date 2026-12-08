"use client";

import type { JSX } from "react";
import Link from "next/link";
import { Button, buttonClasses } from "@/components/ui/button";
import { SidebarNotifications } from "@/components/ui/sidebar-notifications";
import { storefrontBookingLoginPath } from "@/lib/tenant/login-path";
import { useOptionalInbox } from "./inbox-provider";
import { NotificationAction } from "./notification-action";

/** the sidebar bell and its slide-over, fed by the signed-in person's inbox */
export function NotificationBell({ compact = false, onNavigate, onOpenBooking }: {
  compact?: boolean;
  onNavigate?: () => void;
  onOpenBooking?: (id: string) => void;
}): JSX.Element | null {
  const inbox = useOptionalInbox();
  if (!inbox) return null;
  const { slug, state, items, unread, problem, hasMore, loadMore, markAll, openSettings } = inbox;
  const note =
    problem ??
    (state.status === "loading" ? "Loading…" : null) ??
    (state.status === "error" ? "Notifications could not be loaded." : null);

  return (
    <SidebarNotifications alerts={items} unreadCount={unread} compact={compact} onMarkAll={markAll} note={note}
      onSettings={state.status === "ready"
        ? () => {
          onNavigate?.();
          openSettings();
        }
        : undefined}
      emptyTitle={state.status === "signed-out" ? "Sign in to see your notifications" : undefined}
      footer={state.status === "signed-out"
        ? (close) => (
          <Link href={storefrontBookingLoginPath(slug)} prefetch={false}
            onClick={() => {
              close();
              onNavigate?.();
            }}
            className={buttonClasses({ variant: "ghost", className: "w-full text-xs font-semibold" })}>
            Sign in
          </Link>
        )
        : hasMore
          ? () => <Button variant="ghost" className="w-full text-xs font-semibold" onClick={loadMore}>Show older notifications</Button>
          : undefined}
      renderAlert={(item, { body, className, close }) => (
        <NotificationAction item={item} className={className} onOpenBooking={onOpenBooking} onDone={() => {
          close();
          onNavigate?.();
        }}>
          {body}
        </NotificationAction>
      )}
    />
  );
}
