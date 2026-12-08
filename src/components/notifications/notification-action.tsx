"use client";

import type { JSX, ReactNode } from "react";
import Link from "next/link";
import type { InboxItem } from "@/features/user-notifications/model";
import { dashboardDetailHref } from "@/lib/merchant/dashboard-detail-links";
import { useInbox } from "./inbox-provider";

/** what choosing a notification does: it is marked read and its record is opened */
export function NotificationAction({ item, className, children, onDone, onOpenBooking }: {
  item: InboxItem;
  className: string;
  children: ReactNode;
  onDone?: () => void;
  onOpenBooking?: (id: string) => void;
}): JSX.Element {
  const { slug, audience, state, markRead, openInquiry } = useInbox();
  const choose = (): void => {
    markRead(item.id);
    onDone?.();
  };

<<<<<<< HEAD
  if (audience === "team" && item.target?.kind === "booking") {
=======
  if (item.target?.kind === "own-booking") {
    const href = dashboardDetailHref(`/${slug}/customer`, "booking", item.target.id);
    return <Link href={href} prefetch={false} onClick={choose} className={className}>{children}</Link>;
  }

  if (item.target?.kind === "booking") {
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577
    const dashboardPath = `/${slug}/dashboard`;
    // service staff see their schedule, the booking dialog is for the desk
    const canOpen = state.status === "ready" && state.canOpenBookings;
    const href = canOpen ? dashboardDetailHref(dashboardPath, "booking", item.target.id) : `${dashboardPath}/appointments`;
    return <Link href={href} prefetch={false} onClick={choose} className={className}>{children}</Link>;
  }

  const inquiryId = item.target?.kind === "inquiry" ? item.target.id : null;
  return (
    <button type="button" className={className} onClick={() => {
      choose();
      if (inquiryId) openInquiry(inquiryId);
      if (item.target?.kind === "booking") onOpenBooking?.(item.target.id);
    }}>
      {children}
    </button>
  );
}
