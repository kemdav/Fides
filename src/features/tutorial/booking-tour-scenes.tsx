import type { JSX, ReactNode } from "react";
import { StatusPill } from "@/components/admin/primitives";
import { formatPeso } from "@/lib/payments";
import { cn } from "@/lib/utils";
import { SAMPLE_BOOKING, SAMPLE_RECEIPT } from "./booking-tour-sample";
import type { TourScene as TourSceneName } from "./booking-tour-sample";

/** a small example filled with made-up data, so nothing in it can be pressed */
function Example({ label, children }: { label: string; children: ReactNode }): JSX.Element {
  return (
    <div role="img" aria-label={label} className="relative select-none rounded-xl border border-hairline bg-mist p-3">
      <span className="absolute right-2 top-2 rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-muted">Example</span>
      {children}
    </div>
  );
}

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }): JSX.Element {
  return (
    <div className={cn("flex justify-between gap-3 py-1.5", strong && "font-bold text-ink")}>
      <dt className={strong ? undefined : "text-muted"}>{label}</dt>
      <dd className="text-right font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

export function TourExample({ scene }: { scene: TourSceneName }): JSX.Element {
  if (scene === "booking") {
    return (
      <Example label="Example booking with service, time, specialist and total">
        <dl className="mt-5 divide-y divide-hairline rounded-lg border border-hairline bg-white px-3 text-sm">
          <div className="flex items-center justify-between gap-3 py-1.5">
            <dt className="font-semibold text-ink">{SAMPLE_BOOKING.service}</dt>
            <dd><StatusPill tone="success">Confirmed</StatusPill></dd>
          </div>
          <Row label="When" value={SAMPLE_BOOKING.when} />
          <Row label="Specialist" value={SAMPLE_BOOKING.specialist} />
          <Row label="Total" value={formatPeso(SAMPLE_BOOKING.totalCents)} strong />
        </dl>
      </Example>
    );
  }
  return (
    <Example label="Example payment receipt">
      <dl className="mt-5 divide-y divide-hairline rounded-lg border border-hairline bg-white px-3 text-sm">
        <div className="flex items-center justify-between gap-3 py-1.5">
          <dt className="font-mono font-semibold text-ink">{SAMPLE_RECEIPT.number}</dt>
          <dd><StatusPill tone="success">{SAMPLE_RECEIPT.status}</StatusPill></dd>
        </div>
        <Row label="Paid on" value={SAMPLE_RECEIPT.paidAt} />
        <Row label="Method" value={SAMPLE_RECEIPT.method} />
        <Row label="Amount paid" value={formatPeso(SAMPLE_RECEIPT.amountCents)} strong />
      </dl>
    </Example>
  );
}
