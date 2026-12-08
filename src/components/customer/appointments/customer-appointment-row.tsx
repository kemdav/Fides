"use client";

import Link from "next/link";
import { useState } from "react";
import type { JSX } from "react";
import { Icon } from "@/components/admin/icon";
import type { IconName } from "@/components/admin/icon";
import { StatusPill, Surface } from "@/components/admin/primitives";
import { RowActionMenu } from "@/components/admin/row-action-menu";
import type { RowActionMenuItem } from "@/components/admin/row-action-menu";
import { Button, buttonClasses } from "@/components/ui/button";
import {
  BOOKING_STATUS, bookedMinutes, bookingDay, bookingDayNumber, bookingMonth, bookingTimes, bookingTitle, calendarFileHref,
} from "@/features/customer-appointments/model";
import type { CustomerBooking } from "@/features/customer-appointments/model";
import { formatPeso } from "@/lib/payments";
import type { BookingDialog } from "./customer-dialogs";

export function CustomerAppointmentRow({ booking, businessName, slug, onOpen }: {
  booking: CustomerBooking;
  businessName: string;
  slug: string;
  onOpen: (dialog: BookingDialog) => void;
}): JSX.Element {
  const [menuAnchor, setMenuAnchor] = useState<HTMLButtonElement | null>(null);
  const status = BOOKING_STATUS[booking.status];
  const upcoming = booking.group === "upcoming";
  const confirmed = booking.status === "confirmed" && upcoming;
  const bookAgainHref = `/${slug}/book?service=${encodeURIComponent(booking.serviceIds[0] ?? "")}`;
  const menuLabel = `More actions for booking ${booking.reference}`;
  const fields: { label: string; icon: IconName; value: string }[] = [
    { label: "Time & duration", icon: "clock", value: `${bookingTimes(booking)} · ${bookedMinutes(booking.startsAt, booking.endsAt)} min` },
    { label: "Staff", icon: "user", value: booking.staffName ?? "Staff to be assigned" },
    { label: "Branch", icon: "buildings", value: booking.branchName ?? businessName },
  ];

  const menu: RowActionMenuItem[] = [
    ...(upcoming ? [{ label: "Add to calendar", href: calendarFileHref(booking, businessName), download: `${booking.reference}.ics` }] : []),
    ...(upcoming && booking.address
      ? [{ label: "Get directions", href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(booking.address)}`, newTab: true }]
      : []),
    ...(booking.canCancel ? [{ label: "Cancel", onClick: () => onOpen({ kind: "cancel", booking }), tone: "danger" as const, dividerBefore: true }] : []),
  ];

  return (
    <Surface className="@container min-w-0 border border-hairline">
      <div className="flex items-start gap-3 sm:gap-4">
        <time dateTime={booking.startsAt} aria-label={bookingDay(booking.startsAt, booking.timezone)}
          className="flex w-[4.5rem] shrink-0 flex-col items-center rounded-lg border border-burnt/15 bg-burnt/5 px-1.5 py-2 text-burnt sm:w-20">
          <span className="font-display text-2xl leading-none">{bookingDayNumber(booking.startsAt, booking.timezone)}</span>
          <span className="mt-1 text-xs font-semibold">{bookingMonth(booking.startsAt, booking.timezone)}</span>
        </time>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <h3 className="min-w-0 wrap-anywhere text-base font-semibold text-ink sm:text-lg">{bookingTitle(booking)}</h3>
              <span className="rounded-full bg-mist px-2 py-0.5 text-xs font-medium whitespace-nowrap text-muted tabular-nums">{booking.reference}</span>
            </div>
            <StatusPill tone={status.tone}>{status.label}</StatusPill>
          </div>
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 rounded-lg bg-mist p-3 sm:grid-cols-[1.5fr_1fr_1fr] sm:p-4">
        {fields.map(({ label, icon, value }) => (
          <div key={label} className="min-w-0 first:col-span-2 sm:first:col-span-1">
            <dt className="flex items-center gap-1.5 text-xs font-semibold text-muted"><Icon name={icon} className="size-4 shrink-0" />{label}</dt>
            <dd className="mt-1 wrap-anywhere text-sm font-semibold text-ink">{value}</dd>
          </div>
        ))}
      </dl>

      <p className="mt-4 text-sm text-muted"><strong className="font-semibold text-ink">{formatPeso(booking.totalCents)}</strong> total</p>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-hairline pt-3">
        <Button variant="brand" size="xs" aria-haspopup="dialog" onClick={() => onOpen({ kind: "details", booking })}
          className="min-w-0 flex-1 @min-[28rem]:flex-none">
          {confirmed ? <Icon name="qr-code" className="size-4 shrink-0" /> : null}
          <span className="whitespace-normal">{confirmed ? "View booking / Check-in pass" : "View details"}</span>
        </Button>
        {booking.canReschedule ? (
          <Button variant="outline" size="xs" aria-haspopup="dialog" onClick={() => onOpen({ kind: "reschedule", booking })}>Reschedule</Button>
        ) : null}
        {upcoming ? null : (
          <Link href={bookAgainHref} className={buttonClasses({ variant: "outline", size: "xs" })}>Book again</Link>
        )}
        {menu.length > 0 ? (
          <>
            <Button variant="outline" size="xs" aria-label={menuLabel} aria-haspopup="menu" aria-expanded={menuAnchor !== null}
              className="ml-auto w-11 shrink-0 p-0! aria-expanded:bg-mist"
              onClick={(event) => setMenuAnchor(menuAnchor ? null : event.currentTarget)}>
              <Icon name="more" weight="fill" className="size-5" />
            </Button>
            <RowActionMenu label={menuLabel} isOpen={menuAnchor !== null} anchorEl={menuAnchor} onClose={() => setMenuAnchor(null)} items={menu} />
          </>
        ) : null}
      </div>
    </Surface>
  );
}
