import type { JSX } from "react";
import { Icon } from "@/components/admin/icon";
import { StatusPill } from "@/components/admin/primitives";
import { Button } from "@/components/ui/button";
import { formatTimeManila } from "@/lib/date-utils";
import { formatPreviewPrice, getPreviewBookingEstimate, getPreviewEndTime, manilaTimeLabel } from "./customer-preview-data";
import { CustomerResponsiveDateTimeText } from "./customer-responsive-date-time";
import type { PreviewAddOn, PreviewTreatment } from "./customer-preview-data";

export function BookingServiceCount({ count }: { count: number }): JSX.Element {
  return (
    <StatusPill className="rounded-full! bg-brand-tint! text-burnt!">
      {count} {count === 1 ? "service" : "services"} selected
    </StatusPill>
  );
}

export function BookingSummaryDetails({ services, addOns, branch, specialist, day, startsAt }: {
  services: readonly PreviewTreatment[];
  addOns: readonly PreviewAddOn[];
  branch: string;
  specialist: string;
  day: string;
  startsAt: string;
}): JSX.Element {
  if (!services.length) {
    return (
      <p className="rounded-lg bg-mist px-3 py-4 text-sm leading-5 text-muted">
        Your services, schedule, and price will appear here.
      </p>
    );
  }

  const estimate = getPreviewBookingEstimate(services, addOns);
  return (
    <div className="space-y-4 text-sm">
      <BookingServiceCount count={services.length} />
      <dl className="space-y-2">
        {services.map((service) => (
          <div key={service.name} className="flex items-start justify-between gap-3 font-semibold">
            <dt>{service.name} <span className="whitespace-nowrap text-xs font-normal text-muted">· {service.duration} min</span></dt>
            <dd className="shrink-0 tabular-nums">{formatPreviewPrice(service.price)}</dd>
          </div>
        ))}
        {addOns.map((item) => (
          <div key={item.name} className="flex items-start justify-between gap-3 text-muted">
            <dt>{item.name} <span className="whitespace-nowrap text-xs">· +{item.duration} min</span></dt>
            <dd className="shrink-0 tabular-nums">+{formatPreviewPrice(item.price)}</dd>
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
            {day
              ? <time dateTime={day}><CustomerResponsiveDateTimeText value={`${day}T12:00:00+08:00`} /></time>
              : "Choose a date"}
            {startsAt && (
              <span className="block">
                <time dateTime={startsAt}>{formatTimeManila(startsAt)}</time>
                {" – "}
                {formatTimeManila(getPreviewEndTime(startsAt, estimate.duration))}
              </span>
            )}
            <span className="block text-xs font-normal text-muted">{manilaTimeLabel}</span>
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted">Duration</dt>
          <dd className="font-semibold">{estimate.duration} min</dd>
        </div>
      </dl>
      <div className="space-y-1 border-t border-hairline pt-3">
        <p className="flex flex-wrap items-baseline justify-between gap-x-2 font-semibold" aria-live="polite">
          <span>Total</span>
          <span className="text-lg tabular-nums">{formatPreviewPrice(estimate.price)}</span>
        </p>
        <p className="text-xs text-muted">Pay at the studio. No deposit required.</p>
      </div>
    </div>
  );
}

export function BookingConfirmButton({ hint, onConfirm, onCancel }: {
  hint: string;
  onConfirm: () => void;
  onCancel?: () => void;
}): JSX.Element {
  return (
    <div className="w-full space-y-2">
      <div className="flex gap-2">
        {onCancel && <Button variant="secondary" size="form" onClick={onCancel}>Cancel</Button>}
        <Button variant="brand" size="form" className="flex-1" disabled={Boolean(hint)} onClick={onConfirm}>
          Confirm Booking
        </Button>
      </div>
      {hint && <p className="flex items-start gap-1.5 text-xs leading-4 text-muted"><Icon name="alert" className="size-4" />{hint}</p>}
    </div>
  );
}
