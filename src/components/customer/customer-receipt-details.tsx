import type { JSX } from "react";
import { useTenant } from "@/providers/tenant-provider";
import { formatPreviewPrice, manilaTimeLabel } from "./customer-preview-data";
import { CustomerResponsiveDateTimeText } from "./customer-responsive-date-time";
import type { PreviewVisit } from "./customer-preview-data";

export function CustomerReceiptDetails({ visit }: { visit: PreviewVisit }): JSX.Element {
  const { businessName, address, phone, email, show_contact_details } = useTenant();
  const amount = formatPreviewPrice(visit.service.price);
  const contactDetails = [
    { label: "address", value: address },
    { label: "phone", value: phone },
    { label: "email", value: email },
  ].filter(({ value }) => value?.trim());

  return (
    <div className="printable-receipt space-y-4 text-sm">
      <div className="space-y-1">
        <p className="hidden font-display text-2xl print:block">Payment Receipt</p>
        <h3 className="wrap-anywhere text-base font-semibold">{businessName}</h3>
        {show_contact_details !== false && contactDetails.length > 0 && (
          <address className="flex flex-wrap gap-x-3 gap-y-1 wrap-anywhere text-muted not-italic">
            {contactDetails.map(({ label, value }) => <span key={label}>{value}</span>)}
          </address>
        )}
        <p className="text-xs text-muted">Sample receipt</p>
      </div>
      <dl className="grid gap-3 rounded-xl bg-mist p-4 sm:grid-cols-2">
        <div>
          <dt className="text-xs text-muted">Receipt number</dt>
          <dd className="mt-1 font-mono font-semibold">{visit.receiptNumber}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Date / time</dt>
          <dd className="mt-1 font-semibold">
            <time dateTime={visit.startsAt}><CustomerResponsiveDateTimeText value={visit.startsAt} includeTime /></time>
          </dd>
          <dd className="text-xs text-muted">{manilaTimeLabel}</dd>
        </div>
      </dl>
      <dl className="divide-y divide-hairline rounded-xl border border-hairline px-4">
        <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2.5">
          <dt className="text-muted">Reference number</dt>
          <dd className="wrap-anywhere font-mono font-semibold">{visit.reference}</dd>
        </div>
        <div className="flex justify-between gap-4 py-2.5">
          <dt className="text-muted">Payment method</dt>
          <dd className="font-semibold">{visit.method}</dd>
        </div>
      </dl>
      <section className="space-y-2 rounded-xl border border-hairline bg-mist p-4">
        <h3 className="font-semibold">Service Breakdown</h3>
        <dl className="space-y-2">
          <div className="flex justify-between gap-4">
            <dt>{visit.service.name} × 1</dt>
            <dd className="shrink-0 tabular-nums">{amount}</dd>
          </div>
          <div className="flex justify-between gap-4 border-t border-hairline pt-2 font-bold">
            <dt>Total paid</dt>
            <dd className="shrink-0 text-success-deep tabular-nums">{amount}</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
