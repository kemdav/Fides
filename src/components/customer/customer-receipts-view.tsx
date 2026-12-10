"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import type { JSX, ReactNode } from "react";
import { Icon } from "@/components/admin/icon";
import { MetricCard } from "@/components/admin/metric-card";
import { PageHeading, StatusPill, Surface } from "@/components/admin/primitives";
import { Button, buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterButton } from "@/components/ui/filter-button";
import { MetricGrid } from "@/components/ui/metric-grid";
import { DatePicker } from "@/components/ui/date-picker";
import { SearchField } from "@/components/ui/search-field";
import { StackTable } from "@/components/ui/stack-table";
import { timezoneLabel } from "@/features/customer-appointments/model";
import { receiptDateTime, receiptInDateRange, receiptMethod, receiptStatuses } from "@/features/customer-receipts/model";
import type { CustomerReceipt, ReceiptSummary } from "@/features/customer-receipts/model";
import type { ReceiptOpen } from "@/features/customer-receipts/schema";
import { RECEIPTS_TOUR_TARGET, useBookingTour } from "@/features/tutorial/booking-tour";
import { formatPeso, MANILA_TIMEZONE } from "@/lib/payments";
import { cn } from "@/lib/utils";
import { useTenant } from "@/providers/tenant-provider";
import { CustomerReceiptDialog } from "./customer-receipt-dialog";
import { CustomerReceiptPreview } from "./customer-receipt-preview";
import { CustomerRowActions } from "./customer-row-actions";
import { useReceiptDownload } from "./use-receipt-download";
import styles from "./customer-receipt.module.css";

const filters = ["All", "Paid", "Partial", "Refunded", "Voided"] as const;
type ReceiptFilter = (typeof filters)[number];
const columns = ["Receipt Number", "Payment Date & Time", "Services & Specialist", "Payment Method", "Status", "Total Amount", "Action"];
const searchPlaceholder = "Search by receipt #, service, or branch...";

export function CustomerReceipts({ name, receipts, summary, open }: {
  name: string;
  receipts: readonly CustomerReceipt[];
  summary: ReceiptSummary;
  /** a receipt to open straight away, from a link in the overview or My Bookings */
  open: ReceiptOpen;
}): JSX.Element {
  const { slug } = useTenant();
  const tour = useBookingTour();
  // receipts are newest first, so a booking link opens that booking's latest payment
  const linked = receipts.find(({ id, booking }) => (open.payment ? id === open.payment : booking.id === open.booking));
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<ReceiptFilter>("All");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [selection, setSelection] = useState<CustomerReceipt | null>(linked ?? null);
  // the receipt dialog it was opened from comes back when the preview closes
  const [preview, setPreview] = useState<{ receipt: CustomerReceipt; returnTo: CustomerReceipt | null } | null>(null);
  const pdf = useReceiptDownload();
  const query = search.trim().toLowerCase();
  const rangeInvalid = Boolean(from && to && from > to);
  const visible = receipts.filter((receipt) =>
    (status === "All" || status === receipt.status) &&
    (rangeInvalid || receiptInDateRange(receipt.paidAt, from, to)) &&
    (!query || [receipt.number, receipt.booking.reference, receipt.reference, servicesOf(receipt), receipt.booking.branchName || "Main Branch"]
      .some((value) => value.toLowerCase().includes(query))),
  );
  const clearFilters = (): void => { setStatus("All"); setSearch(""); setFrom(""); setTo(""); };

  return (
    <>
      <PageHeading title="Receipts" description="View and download payment receipts for your studio visits" />
      <MetricGrid columns={3} className="sm:grid-cols-3" aria-label="Payment Summary">
        <MetricCard compact featured icon="check-circle" label="Total Paid Visits" value={summary.visits} caption="Fully paid bookings" />
        <MetricCard compact icon="card" label="Total Spent" value={formatPeso(summary.spent)} caption="Recorded payments" />
        <MetricCard compact icon="clock" label="Pending Balances" value={formatPeso(summary.pending)} caption="Due across bookings" />
      </MetricGrid>
      <Surface className="min-w-0 p-0!">
        <div data-tour-target={RECEIPTS_TOUR_TARGET} data-tutorial-target="customer-dashboard-receipts"
          data-tour-active={tour?.activeTarget === RECEIPTS_TOUR_TARGET || undefined} className={cn(
          "relative space-y-3 rounded-t-[10px] border-b border-hairline p-4 sm:p-5",
          tour?.activeTarget === RECEIPTS_TOUR_TARGET && "outline-2 outline-offset-2 outline-burnt",
        )}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl">Payment History</h2>
            <p className="inline-flex items-center gap-1.5 text-xs text-muted">
              <Icon name="clock" className="size-4" /> {timezoneLabel(MANILA_TIMEZONE)}
            </p>
          </div>
          <div className="flex items-center gap-3 sm:justify-between">
            <SearchField aria-label="Search Receipts" placeholder={searchPlaceholder}
              value={search} onChange={(event) => setSearch(event.target.value)}
              inputClassName={cn("text-xs sm:text-sm", !search && "pr-3!")} className="min-w-0 flex-1 sm:w-88 sm:flex-none" />
            <ReceiptFilterMenu status={status} onStatus={setStatus} from={from} to={to} onFrom={setFrom} onTo={setTo}
              rangeInvalid={rangeInvalid} onReset={() => { setStatus("All"); setFrom(""); setTo(""); }} />
          </div>
        </div>
        <p role="status" className="sr-only">{visible.length} {visible.length === 1 ? "receipt" : "receipts"} shown</p>
        {visible.length > 0 ? (
          <StackTable className={cn("w-full table-fixed text-left text-sm text-body", styles.receiptsTable)} aria-label="Payment History">
            <thead className="border-b border-hairline bg-mist text-xs leading-4 font-semibold tracking-wide text-subtle uppercase">
              <tr>{columns.map((column) => <th key={column} scope="col" className="px-2.5 py-4 font-semibold wrap-anywhere first:pl-4 last:text-center xl:px-4">{column}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {visible.map((receipt) => (
                <ReceiptRow key={receipt.id} receipt={receipt}
                  onView={() => setSelection(receipt)}
                  onDownload={() => { pdf.clearError(); setPreview({ receipt, returnTo: null }); }} />
              ))}
            </tbody>
          </StackTable>
        ) : (
          <div className="flex flex-col items-center px-4 pb-6">
            {receipts.length === 0 ? (
              <>
                <EmptyState compact title="No Receipts Yet" description="Receipts will appear here once the studio records a payment for your booking." />
                <Link href={`/${slug}/services`} className={buttonClasses({ variant: "brand", size: "dialog" })}>Browse Services</Link>
              </>
            ) : (
              <>
                <EmptyState compact title="No Matching Receipts" description="Try another search, date range or payment status." />
                <Button variant="outline" onClick={clearFilters}>Clear Filters</Button>
              </>
            )}
          </div>
        )}
      </Surface>
      <CustomerReceiptDialog receipt={selection} customerName={name} onClose={() => setSelection(null)}
        onDownloadPdf={() => { if (!selection) return; pdf.clearError(); setPreview({ receipt: selection, returnTo: selection }); setSelection(null); }} />
      <CustomerReceiptPreview receipt={preview?.receipt ?? null} downloading={preview !== null && pdf.pendingId === preview.receipt.id} error={preview ? pdf.error : null}
        onClose={() => { setSelection(preview?.returnTo ?? null); setPreview(null); }}
        onDownload={() => preview && void pdf.download(preview.receipt.id, preview.receipt.number)} />
    </>
  );
}

function ReceiptFilterMenu({ status, onStatus, from, to, onFrom, onTo, rangeInvalid, onReset }: {
  status: ReceiptFilter;
  onStatus: (status: ReceiptFilter) => void;
  from: string;
  to: string;
  onFrom: (value: string) => void;
  onTo: (value: string) => void;
  rangeInvalid: boolean;
  onReset: () => void;
}): JSX.Element {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const fromId = useId();
  const toId = useId();
  const filtered = status !== "All" || Boolean(from || to);

  useEffect(() => {
    if (!open) return;
    function dismissOutside(event: PointerEvent): void {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", dismissOutside);
    return () => document.removeEventListener("pointerdown", dismissOutside);
  }, [open]);

  function closeFilter(): void {
    setOpen(false);
    triggerRef.current?.focus();
  }

  return (
    <div ref={rootRef} className="relative shrink-0"
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
      onKeyDown={(event) => {
        if (open && event.key === "Escape") {
          event.stopPropagation();
          closeFilter();
        }
      }}>
      <FilterButton ref={triggerRef} open={open} filtered={filtered} aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((current) => !current)} />
      {open && (
        <div id={panelId} role="group" aria-label="Filter receipts"
          className="absolute right-0 z-50 mt-1 max-h-[min(70dvh,32rem)] w-64 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-[10px] border border-hairline bg-white shadow-lg">
          <FilterSection title="Status">
            <div className="pb-2" role="group" aria-label="Payment Status">
              {filters.map((filter) => (
                <button key={filter} type="button" aria-pressed={status === filter}
                  className="block w-full break-words px-4 py-2 text-left text-sm text-body hover:bg-mist focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus aria-pressed:font-semibold aria-pressed:text-burnt"
                  onClick={() => onStatus(filter)}>
                  {filter}
                </button>
              ))}
            </div>
          </FilterSection>
          <FilterSection title="Payment date">
            <div role="group" aria-label="Payment Date" className="space-y-3 px-4 pb-4">
              <div className="space-y-1">
                <label htmlFor={fromId} className="block text-xs font-semibold text-muted">From</label>
                <DatePicker id={fromId} compact value={from} onChange={onFrom} max={to || undefined} invalid={rangeInvalid}
                  placeholder="Any date" ariaLabel="Payments from date" />
              </div>
              <div className="space-y-1">
                <label htmlFor={toId} className="block text-xs font-semibold text-muted">To</label>
                <DatePicker id={toId} compact value={to} onChange={onTo} min={from || undefined} invalid={rangeInvalid}
                  placeholder="Any date" ariaLabel="Payments to date" />
              </div>
              {rangeInvalid && <p role="alert" className="text-xs text-danger-dark">Choose an end date that is not before the start date.</p>}
            </div>
          </FilterSection>
          {filtered && (
            <button type="button" className="block w-full border-t border-hairline px-4 py-2.5 text-left text-xs font-semibold text-burnt hover:bg-mist focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
              onClick={() => { onReset(); closeFilter(); }}>
              Reset filters
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** one collapsible group in the filter menu, like the payments filter in the merchant dashboard */
function FilterSection({ title, children }: { title: string; children: ReactNode }): JSX.Element {
  return (
    <details className="group border-b border-hairline last:border-b-0">
      <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-subtle hover:bg-mist focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus [&::-webkit-details-marker]:hidden">
        {title}
        <span aria-hidden="true" className="group-open:hidden">+</span>
        <span aria-hidden="true" className="hidden group-open:inline">−</span>
      </summary>
      {children}
    </details>
  );
}

function ReceiptRow({ receipt, onView, onDownload }: {
  receipt: CustomerReceipt;
  onView: () => void;
  onDownload: () => void;
}): JSX.Element {
  const { booking, number, status } = receipt;
  return (
    <tr className="wrap-anywhere transition-colors hover:bg-mist/50 md:[&>td]:px-2.5 md:[&>td]:py-3.5 md:[&>td]:align-middle md:[&>td:first-child]:pl-4 xl:[&>td]:px-4">
      <td>
        <span className="block font-semibold text-ink tabular-nums">{number}</span>
        <span className="block text-xs text-muted">Booking {booking.reference}</span>
      </td>
      <td><time className="tabular-nums" dateTime={receipt.paidAt}>{receiptDateTime(receipt.paidAt)}</time></td>
      <td>
        <div>
          <p>{servicesOf(receipt)}</p>
          <p className="text-xs text-muted">{booking.staffName || "Unassigned"} · {booking.branchName || "Main Branch"}</p>
        </div>
      </td>
      <td><StatusPill className="whitespace-normal!">{receiptMethod(receipt.method)}</StatusPill></td>
      <td><StatusPill tone={receiptStatuses[status]} className="whitespace-normal!">{status}</StatusPill></td>
      <td><span className="font-semibold text-ink tabular-nums">{formatPeso(receipt.amountCents)}</span></td>
      <td data-actions>
        <div className="flex justify-end md:justify-center">
          <CustomerRowActions menuLabel={`More actions for receipt ${number}`} items={[
            { label: "View Receipt", onClick: onView },
            { label: "Download as PDF", onClick: onDownload },
          ]} />
        </div>
      </td>
    </tr>
  );
}

function servicesOf({ booking }: CustomerReceipt): string {
  return booking.lines.map((line) => line.name).join(", ") || "Appointment";
}
