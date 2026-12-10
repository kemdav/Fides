"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import type { ReactElement } from "react";
import { Icon } from "@/components/admin/icon";
import { AppointmentCheckInCode } from "@/components/merchant/appointments/appointment-check-in-code";
import { buttonClasses, CheckIcon } from "@/components/ui";
import type { PublicBookingResultDto } from "@/lib/booking/dtos";
import { formatPeso } from "@/lib/payments";

type BookingConfirmationProps = {
  slug: string;
  businessName: string;
  result: PublicBookingResultDto;
  serviceNames: readonly string[];
  addonNames: readonly string[];
  customerName: string;
  customerEmail: string;
  notes?: string;
};

function formatBookingWindow(startsAt: string, endsAt: string, timeZone: string): string {
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  if (Number.isNaN(start.getTime())) return startsAt;
  try {
    const day = new Intl.DateTimeFormat("en-US", {
      timeZone,
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(start);
    const timeFmt = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
    const endPart = Number.isNaN(end.getTime()) ? "" : ` – ${timeFmt.format(end)}`;
    return `${day} · ${timeFmt.format(start)}${endPart}`;
  } catch {
    return startsAt;
  }
}

export function BookingConfirmation({
  slug,
  businessName,
  result,
  serviceNames,
  addonNames,
  customerName,
  customerEmail,
  notes,
}: BookingConfirmationProps): ReactElement {
  const confirmed = result.status === "confirmed";
  const headingRef = useRef<HTMLHeadingElement>(null);

  // the form this replaces had focus, so move it to the confirmation heading
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const reference = result.appointmentId.slice(0, 8).toUpperCase();
  const checkInCode = result.qrPassToken ?? result.appointmentId;
  const rows: { label: string; value: string }[] = [
    { label: "Booking reference", value: reference },
    { label: "Guest", value: customerName },
    { label: serviceNames.length === 1 ? "Service" : "Services", value: serviceNames.join(", ") },
    ...(addonNames.length > 0 ? [{ label: "Add-ons", value: addonNames.join(", ") }] : []),
    {
      label: "Date & time",
      value: `${formatBookingWindow(result.startsAt, result.endsAt, result.timezone)} (${result.timezone})`,
    },
    { label: "Duration", value: `${result.totalDurationMinutes} min` },
    { label: "Staff", value: result.assignedStaffName },
    { label: "Total", value: formatPeso(result.totalPriceCents) },
    { label: "Status", value: confirmed ? "Confirmed" : "Pending approval" },
  ];

  return (
    <section className="rounded-2xl border border-line bg-white p-5 shadow-sm sm:p-8">
      <div className="flex items-start gap-3">
        {confirmed ? (
          <CheckIcon tone="success" className="mt-0.5 size-10 shrink-0" />
        ) : (
          <span
            aria-hidden="true"
            className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-full bg-warn-bg text-warn-fg"
          >
            <Icon name="clock" className="size-5" />
          </span>
        )}
        <div className="min-w-0">
          <h2
            ref={headingRef}
            tabIndex={-1}
            className="text-xl font-semibold text-ink focus-visible:outline-none sm:text-2xl"
          >
            {confirmed ? "Your Booking Is Confirmed" : "Booking Request Received"}
          </h2>
          <p className="mt-1 text-sm leading-6 text-muted wrap-anywhere">
            {confirmed
              ? `Your appointment at ${businessName} is locked in. We are emailing these details to ${customerEmail} — keep this one-time check-in pass handy for your visit.`
              : `${businessName} will review your request shortly. We will email ${customerEmail} with your one-time check-in QR pass once your booking is confirmed.`}
          </p>
        </div>
      </div>

      <dl className="mt-6 divide-y divide-line rounded-xl border border-line px-4">
        {rows.map(({ label, value }) => (
          <div
            key={label}
            className="flex flex-col gap-1 py-3 text-sm sm:flex-row sm:justify-between sm:gap-6"
          >
            <dt className="text-muted">{label}</dt>
            <dd className="font-semibold text-ink wrap-anywhere sm:text-right">{value}</dd>
          </div>
        ))}
      </dl>

      {notes?.trim() ? (
        <div className="mt-4 rounded-xl border border-hairline bg-mist px-4 py-3 text-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Special requests</p>
          <p className="mt-1 whitespace-pre-wrap wrap-anywhere text-ink">{notes.trim()}</p>
        </div>
      ) : null}

      {confirmed ? (
        <div className="mt-6 space-y-2">
          <AppointmentCheckInCode
            code={checkInCode}
            expiresAt={result.qrPassExpiresAt}
            timeZone={result.timezone}
            oneTime
            downloadName={`${slug}-${reference.toLowerCase()}-qr.png`}
          />
          <p className="text-xs leading-5 text-muted">
            Show this QR code at the front desk when you arrive. It is valid for one check-in only.
          </p>
        </div>
      ) : (
        <p
          role="status"
          className="mt-6 rounded-xl bg-warn-bg px-4 py-3 text-sm leading-6 text-warn-fg"
        >
          Your booking is awaiting confirmation from {businessName}. Your one-time check-in QR code
          will appear once approved.
        </p>
      )}

      <div className="mt-8 flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:justify-end">
        <Link
          href={`/${slug}/services`}
          className={buttonClasses({ variant: "brand-outline", size: "md" })}
        >
          Book another service
        </Link>
        <Link href={`/${slug}`} className={buttonClasses({ variant: "brand", size: "md" })}>
          Back to storefront
        </Link>
      </div>
    </section>
  );
}
