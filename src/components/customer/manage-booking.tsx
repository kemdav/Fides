"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { JSX } from "react";
import { StatusPill, Surface } from "@/components/admin/primitives";
import { Button, buttonClasses } from "@/components/ui/button";
import { BOOKING_STATUS, bookingTitle, calendarFileHref } from "@/features/customer-appointments/model";
import type { CustomerBooking } from "@/features/customer-appointments/model";
import type { BookingTarget } from "@/features/customer-appointments/schema";
import { useTenant } from "@/providers/tenant-provider";
import { BookingFacts, CustomerBookingDialogs } from "./manage-booking-dialogs";
import type { BookingDialog } from "./manage-booking-dialogs";

/** the page behind "manage booking" in an email: one booking, no sign-in */
export function ManageBooking({ booking, token, siteOpen }: {
  booking: CustomerBooking;
  token: string;
  /** false while the website is offline: its other pages are closed, so nothing here links to them */
  siteOpen: boolean;
}): JSX.Element {
  const { slug, businessName, phone, email } = useTenant();
  const router = useRouter();
  const [kind, setKind] = useState<BookingDialog["kind"] | null>(null);
  const [message, setMessage] = useState("");
  const target = useMemo<BookingTarget>(() => ({ slug, token }), [slug, token]);
  const status = BOOKING_STATUS[booking.status];
  const open = booking.status === "pending_approval" || booking.status === "confirmed";

  return (
    <main className="min-h-dvh bg-powder px-4 py-8 text-ink sm:py-12">
      <div className="mx-auto flex max-w-xl flex-col gap-5">
        {siteOpen ? (
          <Link href={`/${slug}`} className="self-start rounded-sm font-display text-xl text-burnt underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-glyph">
            {businessName}
          </Link>
        ) : <p className="font-display text-xl text-burnt">{businessName}</p>}
        <Surface className="space-y-4 rounded-xl border border-hairline">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="font-display text-2xl leading-tight">Your booking</h1>
              <p className="mt-1 wrap-anywhere text-sm text-muted">{bookingTitle(booking)}</p>
            </div>
            <StatusPill tone={status.tone}>{status.label}</StatusPill>
          </div>
          <p role="status" className={message ? "rounded-lg bg-mist px-4 py-3 text-sm font-semibold text-success-deep" : "sr-only"}>{message}</p>
          <BookingFacts booking={booking} />
          {!siteOpen && (phone || email) ? (
            <p className="wrap-anywhere text-sm text-muted">To reach the business: {[phone, email].filter(Boolean).join(" · ")}</p>
          ) : null}
          <div className="flex flex-col gap-3 border-t border-hairline pt-4 sm:flex-row sm:flex-wrap sm:justify-end">
            {siteOpen ? <Link href={`/${slug}/contact`} className={buttonClasses({ variant: "outline", className: "sm:mr-auto" })}>Contact business</Link> : null}
            {open && booking.group === "upcoming" ? (
              <a href={calendarFileHref(booking, businessName)} download={`${booking.reference}.ics`} className={buttonClasses({ variant: "outline" })}>Add to calendar</a>
            ) : null}
            {booking.canCancel ? <Button variant="outline" aria-haspopup="dialog" onClick={() => setKind("cancel")}>Cancel booking</Button> : null}
            {booking.canReschedule ? <Button variant="brand" aria-haspopup="dialog" onClick={() => setKind("reschedule")}>Reschedule</Button> : null}
            {open || !siteOpen ? null : <Link href={`/${slug}/services`} className={buttonClasses({ variant: "brand" })}>Book again</Link>}
          </div>
        </Surface>
      </div>
      <CustomerBookingDialogs dialog={kind ? { kind, booking } : null} target={target} slug={slug}
        onClose={() => setKind(null)} onOpen={(dialog) => setKind(dialog.kind)}
        onDone={(done) => { setKind(null); setMessage(done); router.refresh(); }} />
    </main>
  );
}
