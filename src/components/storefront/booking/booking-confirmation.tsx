"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import type { ReactElement } from "react";
import { AppointmentCheckInCode } from "@/components/merchant/appointments/appointment-check-in-code";
import { buttonClasses, CheckIcon } from "@/components/ui";
import { appointmentWhen } from "@/features/user-notifications/appointment-email-model";
import type { PublicBookingResultDto } from "@/lib/booking/dtos";
import { formatPeso } from "@/lib/payments";

type Props = {
  slug: string;
  result: PublicBookingResultDto;
  services: string[];
  email: string;
};

export function BookingConfirmation({ slug, result, services, email }: Props): ReactElement {
  const confirmed = result.status === "confirmed";
  const heading = useRef<HTMLHeadingElement>(null);

  // the form this replaces had focus, so move it to the news
  useEffect(() => heading.current?.focus(), []);

  const rows: [string, string][] = [
    ["Services", services.join(", ")],
    ["When", appointmentWhen(result.startsAt, result.timezone)],
    ["Staff", result.assignedStaffName],
    ["Total", formatPeso(result.totalPriceCents)],
    ["Status", confirmed ? "Confirmed" : "Waiting for approval"],
  ];

  return (
    <section className="rounded-2xl border border-line bg-white p-5 shadow-sm sm:p-8">
      <CheckIcon tone="success" className="size-10" />
      <h2 ref={heading} tabIndex={-1} className="mt-4 text-xl font-semibold text-ink focus-visible:outline-none">
        {confirmed ? "Your booking is confirmed" : "Your booking request was sent"}
      </h2>
      <p className="mt-1 text-sm text-muted wrap-anywhere">
        {confirmed
          ? `We are emailing these details to ${email}.`
          : `The business still has to approve it. We will email ${email}, with your check-in code once it is confirmed.`}
      </p>

      <dl className="mt-6 divide-y divide-line rounded-xl border border-line px-4">
        {rows.map(([label, value]) => (
          <div key={label} className="flex flex-col gap-1 py-3 text-sm sm:flex-row sm:justify-between sm:gap-6">
            <dt className="text-muted">{label}</dt>
            <dd className="font-semibold text-ink sm:text-right">{value}</dd>
          </div>
        ))}
      </dl>

      {confirmed ? (
        <div className="mt-6">
          <AppointmentCheckInCode code={result.appointmentId} />
          <p className="mt-2 text-xs/5 text-muted">Show this at the front desk. It works for one check-in. Save it now, or use the copy in your email.</p>
        </div>
      ) : null}

      <div className="mt-8 flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:justify-end">
        <Link href={`/${slug}/services`} className={buttonClasses({ variant: "brand-outline", size: "md" })}>Book another</Link>
        <Link href={`/${slug}`} className={buttonClasses({ variant: "brand", size: "md" })}>Done</Link>
      </div>
    </section>
  );
}
