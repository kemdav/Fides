"use client";

import { useState } from "react";
import type { JSX } from "react";
import Link from "next/link";
import { Icon } from "@/components/admin/icon";
import type { IconName } from "@/components/admin/icon";
import { StatusPill, Surface } from "@/components/admin/primitives";
import { RowActionMenu } from "@/components/admin/row-action-menu";
import type { RowActionMenuItem } from "@/components/admin/row-action-menu";
import { Button, buttonClasses } from "@/components/ui/button";
import type { CustomerAppointmentDto } from "@/features/customer-appointments/mappers";
import { MANILA_TIMEZONE } from "@/lib/date-utils";
import { receiptHref } from "@/lib/tenant/login-path";
import { cn } from "@/lib/utils";
import {
  buildRebookHref,
  formatAppointmentTimeRange,
  formatPriceFromCents,
  getPaymentSummary,
  longDayFormat,
  statusTones,
} from "./customer-appointments-format";
import type { CustomerDialog } from "./customer-dialogs";

const dayOfMonth = new Intl.DateTimeFormat("en-PH", {
  timeZone: MANILA_TIMEZONE,
  day: "numeric",
});
const monthAndYear = new Intl.DateTimeFormat("en-PH", {
  timeZone: MANILA_TIMEZONE,
  month: "short",
  year: "numeric",
});

function calendarEventHref(
  booking: CustomerAppointmentDto,
  businessName: string,
  slug: string
): string {
  const stamp = (date: Date): string =>
    date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const escape = (value: string): string =>
    value
      .replaceAll("\\", "\\\\")
      .replaceAll(",", "\\,")
      .replaceAll(";", "\\;")
      .replace(/\r?\n/g, "\\n");
  const location = booking.branchAddress
    ? `${booking.branchName}, ${booking.branchAddress}`
    : booking.branchName;
  const content = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Fides//Customer Appointments//EN",
    "BEGIN:VEVENT",
    `UID:${booking.id}@${slug}.fides`,
    `DTSTAMP:${stamp(new Date(booking.updates.at(-1)?.at ?? booking.startsAt))}`,
    `DTSTART:${stamp(new Date(booking.startsAt))}`,
    `DTEND:${stamp(new Date(booking.endsAt))}`,
    `SUMMARY:${escape(booking.title)}`,
    `LOCATION:${escape(location)}`,
    `DESCRIPTION:${escape(businessName)}\\nBooking ${booking.reference}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(content)}`;
}

type PrimaryAction =
  | { kind: "button"; label: string; onClick: () => void; icon?: IconName }
  | { kind: "link"; label: string; href: string; icon?: IconName };

function bookingActions(
  booking: CustomerAppointmentDto,
  businessName: string,
  slug: string,
  open: (dialog: CustomerDialog) => void
): {
  primary: PrimaryAction;
  secondary: RowActionMenuItem[];
} {
  const details = (): void => open({ kind: "details", booking });
  const cancel = (): void => open({ kind: "cancel", booking });
  const reschedule = (): void => open({ kind: "reschedule", booking });
  const rebookHref = buildRebookHref(slug, booking);

  switch (booking.status) {
    case "Pending approval":
      return {
        primary: { kind: "button", label: "View request", onClick: details },
        secondary: [
          { label: "Reschedule", onClick: reschedule },
          {
            label: "Cancel request",
            onClick: cancel,
            tone: "danger",
            dividerBefore: true,
          },
        ],
      };
    case "Confirmed": {
      const secondary: RowActionMenuItem[] = [
        {
          label: "Add to calendar",
          href: calendarEventHref(booking, businessName, slug),
          download: `${booking.reference}.ics`,
        },
      ];
      if (booking.branchAddress) {
        secondary.push({
          label: "Get directions",
          href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(booking.branchAddress)}`,
          newTab: true,
        });
      }
      secondary.push({
        label: "Cancel",
        onClick: cancel,
        tone: "danger",
        dividerBefore: true,
      });
      return {
        primary: {
          kind: "button",
          label: "View booking / Check-in pass",
          icon: "qr-code",
          onClick: details,
        },
        secondary,
      };
    }
    case "Checked in":
    case "In service":
      return {
        primary: {
          kind: "button",
          label: "View details",
          onClick: details,
        },
        secondary: [],
      };
    case "Completed":
      return {
        primary: {
          kind: "link",
          label: "Book again",
          icon: "calendar",
          href: rebookHref,
        },
        secondary: [],
      };
    case "Cancelled":
      return {
        primary: { kind: "link", label: "Book again", href: rebookHref },
        secondary: [
          { label: "View cancellation details", onClick: details },
        ],
      };
    case "Declined":
      return {
        primary: {
          kind: "link",
          label: "Choose another schedule",
          href: rebookHref,
        },
        secondary: [{ label: "View details", onClick: details }],
      };
    case "Expired":
    case "No-show":
      return {
        primary: { kind: "link", label: "Book again", href: rebookHref },
        secondary: [{ label: "View details", onClick: details }],
      };
  }
}

export function CustomerAppointmentRow({
  booking,
  businessName,
  slug,
  onOpen,
}: {
  booking: CustomerAppointmentDto;
  businessName: string;
  slug: string;
  onOpen: (dialog: CustomerDialog) => void;
}): JSX.Element {
  const [menuAnchor, setMenuAnchor] = useState<HTMLButtonElement | null>(null);
  const packageNames = booking.lineItems
    .filter((item) => item.lineType === "package")
    .map((item) => item.name);
  const addOnNames = booking.lineItems
    .filter((item) => item.lineType === "addon")
    .map((item) => item.name);
  const starts = new Date(booking.startsAt);
  const payment = getPaymentSummary(booking);
  const { primary, secondary } = bookingActions(
    booking,
    businessName,
    slug,
    onOpen
  );
  const confirmed = booking.status === "Confirmed";
  const completed = booking.status === "Completed";
  const menuLabel = `More actions for ${booking.reference}`;
  const fields: { label: string; icon: IconName; value: string }[] = [
    {
      label: "Time & duration",
      icon: "clock",
      value: `${formatAppointmentTimeRange(booking)} · ${booking.durationMinutes} min`,
    },
    {
      label: "Staff",
      icon: "user",
      value: booking.staffName ?? "Staff to be assigned",
    },
    { label: "Branch", icon: "buildings", value: booking.branchName },
  ];

  return (
    <Surface className="@container min-w-0 border border-hairline">
      <div className="flex items-start gap-3 sm:gap-4">
        <time
          dateTime={booking.startsAt}
          aria-label={longDayFormat.format(starts)}
          className="flex w-[4.5rem] shrink-0 flex-col items-center rounded-lg border border-burnt/15 bg-burnt/5 px-1.5 py-2 text-burnt sm:w-20"
        >
          <span className="font-display text-2xl leading-none">
            {dayOfMonth.format(starts)}
          </span>
          <span className="mt-1 text-xs font-semibold">
            {monthAndYear.format(starts)}
          </span>
        </time>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <h3 className="min-w-0 wrap-anywhere text-base font-semibold text-ink sm:text-lg">
                {booking.title}
              </h3>
              <span className="rounded-full bg-mist px-2 py-0.5 text-xs font-medium whitespace-nowrap text-muted tabular-nums">
                {booking.reference}
              </span>
            </div>
            <StatusPill tone={statusTones[booking.status]}>
              {booking.status}
            </StatusPill>
          </div>
          {packageNames.length > 0 && (
            <p className="text-sm text-body">{packageNames.join(", ")}</p>
          )}
          {addOnNames.length > 0 && (
            <p className="text-sm text-muted">
              Add-ons · {addOnNames.join(", ")}
            </p>
          )}
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 rounded-lg bg-mist p-3 sm:grid-cols-[1.5fr_1fr_1fr] sm:p-4">
        {fields.map(({ label, icon, value }) => (
          <div
            key={label}
            className="min-w-0 first:col-span-2 sm:first:col-span-1"
          >
            <dt className="flex items-center gap-1.5 text-xs font-semibold text-muted">
              <Icon name={icon} className="size-4 shrink-0" />
              {label}
            </dt>
            <dd className="mt-1 text-sm font-semibold text-ink">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-muted">Payment</span>
          <StatusPill tone={payment.tone}>{payment.label}</StatusPill>
        </div>
        <p className="text-muted">
          <strong className="font-semibold text-ink">
            {formatPriceFromCents(booking.totalCents)}
          </strong>{" "}
          total
          {payment.dueCents > 0 && (
            <>
              {" "}
              ·{" "}
              <strong className="font-semibold text-ink">
                {formatPriceFromCents(payment.dueCents)}
              </strong>{" "}
              remaining
            </>
          )}
        </p>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-hairline pt-3">
        {primary.kind === "link" ? (
          <Link
            href={primary.href}
            className={buttonClasses({
              variant: "brand",
              size: "xs",
              className: completed
                ? "gap-1.5!"
                : "min-w-0 flex-1 @min-[28rem]:flex-none",
            })}
          >
            {primary.icon && (
              <Icon name={primary.icon} className="size-4 shrink-0" />
            )}
            <span className="whitespace-normal">{primary.label}</span>
          </Link>
        ) : (
          <Button
            variant="brand"
            size="xs"
            aria-haspopup="dialog"
            onClick={primary.onClick}
            className={
              completed
                ? "gap-1.5!"
                : "min-w-0 flex-1 @min-[28rem]:flex-none"
            }
          >
            {primary.icon && (
              <Icon name={primary.icon} className="size-4 shrink-0" />
            )}
            <span className="whitespace-normal">{primary.label}</span>
          </Button>
        )}

        {completed && (
          <>
            {booking.receipt && (
              <Link
                href={receiptHref(slug, booking.id)}
                className={buttonClasses({ variant: "ghost", size: "xs", className: "gap-1.5! px-2.5! text-muted! hover:text-burnt!" })}
              >
                <Icon name="document" className="size-4 shrink-0" /> View
                receipt
              </Link>
            )}
            <Button
              variant="ghost"
              size="xs"
              aria-haspopup="dialog"
              className="gap-1.5! px-2.5! text-muted! hover:text-burnt!"
              onClick={() => onOpen({ kind: "details", booking })}
            >
              <Icon name="eye" className="size-4 shrink-0" /> View details
            </Button>
            <div className="ml-auto flex shrink-0">
              {booking.review ? (
                <span className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-brand-tint px-2.5 text-xs font-semibold text-burnt tabular-nums max-md:h-11">
                  Reviewed · <span aria-hidden="true">★</span>{" "}
                  {booking.review.rating.toFixed(1)}
                  <span className="sr-only"> out of 5 stars</span>
                </span>
              ) : (
                <Button
                  variant="outline"
                  size="xs"
                  aria-haspopup="dialog"
                  onClick={() => onOpen({ kind: "review", booking })}
                  className="gap-1.5! rounded-full! border-burnt/20! bg-brand-tint! text-burnt! hover:bg-burnt/15!"
                >
                  <span
                    aria-hidden="true"
                    className="grid size-4 shrink-0 place-items-center text-base leading-none"
                  >
                    ★
                  </span>
                  Leave a Review
                </Button>
              )}
            </div>
          </>
        )}

        {confirmed ? (
          <Button
            variant="outline"
            size="xs"
            aria-haspopup="dialog"
            onClick={() => onOpen({ kind: "reschedule", booking })}
          >
            Reschedule
          </Button>
        ) : (
          secondary.map((item) => {
            const className = buttonClasses({
              variant: item.tone === "danger" ? "ghost" : "outline",
              size: "xs",
              className:
                item.tone === "danger"
                  ? "hidden text-danger-dark! hover:bg-danger-bg! lg:inline-flex"
                  : "hidden lg:inline-flex",
            });
            return item.href ? (
              <a
                key={item.label}
                href={item.href}
                download={item.download}
                target={item.newTab ? "_blank" : undefined}
                rel={item.newTab ? "noreferrer" : undefined}
                className={className}
              >
                {item.label}
              </a>
            ) : (
              <button
                key={item.label}
                type="button"
                onClick={item.onClick}
                className={className}
              >
                {item.label}
              </button>
            );
          })
        )}

        {secondary.length > 0 && (
          <Button
            variant="outline"
            size="xs"
            aria-label={menuLabel}
            aria-haspopup="menu"
            aria-expanded={menuAnchor !== null}
            className={cn(
              "ml-auto w-11 shrink-0 p-0! aria-expanded:bg-mist",
              !confirmed && "lg:hidden"
            )}
            onClick={(event) =>
              setMenuAnchor(menuAnchor ? null : event.currentTarget)
            }
          >
            <Icon name="more" weight="fill" className="size-5" />
          </Button>
        )}
        <RowActionMenu
          label={menuLabel}
          isOpen={menuAnchor !== null}
          anchorEl={menuAnchor}
          onClose={() => setMenuAnchor(null)}
          items={secondary}
        />
      </div>
    </Surface>
  );
}
