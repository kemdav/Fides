import type { JSX } from "react";
import { Icon } from "@/components/admin/icon";
import { StatusPill } from "@/components/admin/primitives";
import { Button } from "@/components/ui/button";
<<<<<<< HEAD
import { formatTimeManila } from "@/lib/date-utils";
import { formatPreviewPrice, getPreviewBookingEstimate, getPreviewEndTime, manilaTimeLabel } from "./customer-preview-data";
import { CustomerResponsiveDateTimeText } from "./customer-responsive-date-time";
import type { PreviewAddOn, PreviewTreatment } from "./customer-preview-data";
=======
import { bookingDay, bookingTime, timezoneLabel } from "@/features/customer-appointments/model";
import { formatPeso } from "@/lib/payments";

export type SummaryItem = { id: string; name: string; durationMinutes: number; priceCents: number };
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577

export function BookingServiceCount({ count }: { count: number }): JSX.Element {
  return (
    <StatusPill className="rounded-full! bg-brand-tint! text-burnt!">
      {count} {count === 1 ? "service" : "services"} selected
    </StatusPill>
  );
}

export function BookingSummaryDetails({ services, addOns, branch, specialist, day, startsAt, timezone }: {
  services: readonly SummaryItem[];
  addOns: readonly SummaryItem[];
  branch: string;
  specialist: string;
  day: string;
  startsAt: string;
  timezone: string;
}): JSX.Element {
  if (!services.length) {
    return (
      <p className="rounded-lg bg-mist px-3 py-4 text-sm leading-5 text-muted">
        Your services, schedule, and price will appear here.
      </p>
    );
  }

  const items = [...services, ...addOns];
  const duration = items.reduce((sum, item) => sum + item.durationMinutes, 0);
  const total = items.reduce((sum, item) => sum + item.priceCents, 0);
  return (
    <div className="space-y-4 text-sm">
      <BookingServiceCount count={services.length} />
      <dl className="space-y-2">
        {services.map((service) => (
          <div key={service.id} className="flex items-start justify-between gap-3 font-semibold">
            <dt>{service.name} <span className="whitespace-nowrap text-xs font-normal text-muted">· {service.durationMinutes} min</span></dt>
            <dd className="shrink-0 tabular-nums">{formatPeso(service.priceCents)}</dd>
          </div>
        ))}
        {addOns.map((item) => (
          <div key={item.id} className="flex items-start justify-between gap-3 text-muted">
            <dt>{item.name} <span className="whitespace-nowrap text-xs">· +{item.durationMinutes} min</span></dt>
            <dd className="shrink-0 tabular-nums">+{formatPeso(item.priceCents)}</dd>
          </div>
        ))}
      </dl>
      <dl className="space-y-2 rounded-lg bg-mist p-3">
        <div className="grid grid-cols-[auto_1fr] gap-3">
          <dt className="text-muted">Branch</dt>
          <dd className="text-right font-semibold">{branch}</dd>
        </div>
        <div className="grid grid-cols-[auto_1fr] gap-3">
          <dt className="text-muted">Specialist</dt>
          <dd className="text-right font-semibold">{specialist}</dd>
        </div>
        <div className="grid grid-cols-[auto_1fr] gap-3">
          <dt className="text-muted">Schedule</dt>
          <dd className="min-w-0 text-right font-semibold">
<<<<<<< HEAD
            {day
              ? <time dateTime={day}><CustomerResponsiveDateTimeText value={`${day}T12:00:00+08:00`} /></time>
              : "Choose a date"}
=======
            {day ? <time dateTime={day}>{bookingDay(`${day}T12:00:00Z`, "UTC")}</time> : "Choose a date"}
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577
            {startsAt && (
              <span className="block">
                <time dateTime={startsAt}>{bookingTime(startsAt, timezone)}</time>
                {" – "}
                {bookingTime(new Date(Date.parse(startsAt) + duration * 60_000).toISOString(), timezone)}
              </span>
            )}
            <span className="block text-xs font-normal text-muted">{timezoneLabel(timezone)}</span>
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted">Duration</dt>
          <dd className="font-semibold">{duration} min</dd>
        </div>
      </dl>
      <div className="space-y-1 border-t border-hairline pt-3">
        <p className="flex flex-wrap items-baseline justify-between gap-x-2 font-semibold" aria-live="polite">
          <span>Total</span>
          <span className="text-lg tabular-nums">{formatPeso(total)}</span>
        </p>
        <p className="text-xs text-muted">Pay at your visit. No online payment is taken.</p>
      </div>
    </div>
  );
}

export function BookingConfirmButton({ hint, pending, onConfirm, onCancel }: {
  hint: string;
  pending: boolean;
  onConfirm: () => void;
  onCancel?: () => void;
}): JSX.Element {
  return (
    <div className="w-full space-y-2">
      <div className="flex gap-2">
        {onCancel && <Button variant="secondary" size="form" onClick={onCancel}>Cancel</Button>}
        <Button variant="brand" size="form" className="flex-1" disabled={Boolean(hint) || pending} onClick={onConfirm}>
          {pending ? "Booking…" : "Confirm Booking"}
        </Button>
      </div>
      {hint && <p className="flex items-start gap-1.5 text-xs leading-4 text-muted"><Icon name="alert" className="size-4" />{hint}</p>}
    </div>
  );
}
