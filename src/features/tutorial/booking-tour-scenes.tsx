import type { JSX, ReactNode } from "react";
import { Icon } from "@/components/admin/icon";
import { StatusPill } from "@/components/admin/primitives";
import { formatPeso } from "@/lib/payments";
import { cn } from "@/lib/utils";
import { SAMPLE_BOOKING, SAMPLE_DAYS, SAMPLE_RECEIPT, SAMPLE_SERVICES, SAMPLE_TIMES } from "./booking-tour-sample";
import type { TourStepKey } from "./booking-tour-sample";

/** a picture of the real screen filled with example data, so nothing in it can be pressed */
function Scene({ label, children }: { label: string; children: ReactNode }): JSX.Element {
  return (
    <div role="img" aria-label={label} className="relative select-none space-y-3 rounded-xl border border-hairline bg-mist p-3 sm:p-4">
      <span className="absolute right-3 top-3 rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-muted">Sample</span>
      {children}
    </div>
  );
}

const chip = (selected: boolean): string => cn(
  "rounded-lg border px-3 py-2 text-center text-sm",
  selected ? "border-burnt bg-brand-tint font-semibold text-burnt" : "border-hairline bg-white text-body",
);

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }): JSX.Element {
  return (
    <div className={cn("flex justify-between gap-4 py-2", strong && "font-bold text-ink")}>
      <dt className={strong ? undefined : "text-muted"}>{label}</dt>
      <dd className="text-right font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

export function TourScene({ step }: { step: TourStepKey }): JSX.Element {
  if (step === "browse") {
    return (
      <Scene label="Sample list of services with prices and durations">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Services</p>
        <ul className="space-y-2">
          {SAMPLE_SERVICES.map((service) => (
            <li key={service.name} className={cn("flex items-center justify-between gap-3 rounded-lg border bg-white p-3",
              service.selected ? "border-burnt" : "border-hairline")}>
              <div className="min-w-0">
                <p className="font-semibold text-ink">{service.name}</p>
                <p className="mt-0.5 flex items-center gap-1 text-xs text-muted"><Icon name="clock" className="size-3.5" />{service.minutes} min</p>
              </div>
              <span className="shrink-0 font-semibold tabular-nums text-ink">{formatPeso(service.priceCents)}</span>
            </li>
          ))}
        </ul>
      </Scene>
    );
  }
  if (step === "time") {
    return (
      <Scene label="Sample day and time choices with a specialist and branch">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Pick a day</p>
        <div className="grid grid-cols-4 gap-2">
          {SAMPLE_DAYS.map((day) => (
            <div key={day.day} className={chip(day.selected)}>
              <span className="block text-xs">{day.weekday}</span>
              <span className="block font-semibold">{day.day}</span>
            </div>
          ))}
        </div>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Open times</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {SAMPLE_TIMES.map((time) => <div key={time.label} className={chip(time.selected)}>{time.label}</div>)}
        </div>
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-body">
          <span className="inline-flex items-center gap-1.5"><Icon name="user" className="size-4 text-glyph" />{SAMPLE_BOOKING.specialist}</span>
          <span className="inline-flex items-center gap-1.5"><Icon name="buildings" className="size-4 text-glyph" />{SAMPLE_BOOKING.branch}</span>
        </p>
      </Scene>
    );
  }
  if (step === "confirm") {
    return (
      <Scene label="Sample booking summary before confirming">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Your booking</p>
        <dl className="divide-y divide-hairline rounded-lg border border-hairline bg-white px-3 text-sm">
          <Row label="Service" value={SAMPLE_BOOKING.service} />
          <Row label="When" value={SAMPLE_BOOKING.when} />
          <Row label="Specialist" value={SAMPLE_BOOKING.specialist} />
          <Row label="Branch" value={SAMPLE_BOOKING.branch} />
          <Row label="Total" value={formatPeso(SAMPLE_BOOKING.totalCents)} strong />
        </dl>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="min-w-0 flex-1 text-xs text-muted">Some businesses approve a booking before it is confirmed.</p>
          <span className="rounded-lg bg-burnt px-4 py-2 text-sm font-semibold text-on-burnt">Confirm booking</span>
        </div>
      </Scene>
    );
  }
  return (
    <Scene label="Sample payment receipt">
      <dl className="divide-y divide-hairline rounded-lg border border-hairline bg-white px-3 text-sm">
        <div className="flex items-center justify-between gap-3 py-2">
          <dt className="font-mono font-semibold text-ink">{SAMPLE_RECEIPT.number}</dt>
          <dd><StatusPill tone="success">{SAMPLE_RECEIPT.status}</StatusPill></dd>
        </div>
        <Row label="Paid on" value={SAMPLE_RECEIPT.paidAt} />
        <Row label="Method" value={SAMPLE_RECEIPT.method} />
        <Row label="Reference" value={SAMPLE_RECEIPT.reference} />
        <Row label="Amount paid" value={formatPeso(SAMPLE_RECEIPT.amountCents)} strong />
      </dl>
      <p className="flex items-center gap-1.5 text-xs font-semibold text-burnt"><Icon name="document" className="size-4" />Download as PDF</p>
    </Scene>
  );
}
