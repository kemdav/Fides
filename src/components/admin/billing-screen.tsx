"use client";

import Link from "next/link";
import { useId, useState, type ReactNode } from "react";
import { invoiceExportAction, invoicePageAction, proofPageAction } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { MetricGrid } from "@/components/ui/metric-grid";
import { Pager } from "@/components/ui/pager";
import { SearchField } from "@/components/ui/search-field";
import { Spinner } from "@/components/ui/spinner";
import { useServerPage } from "@/components/ui/use-server-page";
import {
  balanceCents,
  EXPORT_LIMIT,
  formatCents,
  invoicesCsv,
  invoiceStatusLabels,
  kindLabels,
  type BillingStats,
  type BillingTab,
  type InvoiceItem,
  type InvoicePage,
  type InvoiceStatus,
  type InvoiceStatusFilter,
  type ProofItem,
  type ProofPage,
  type ProofStatusFilter,
} from "@/features/billing/admin/model";
import { formatDay } from "@/features/tenants/model";
import { downloadCsv } from "@/lib/csv";
import { cn } from "@/lib/utils";
import { Icon } from "./icon";
import { MetricCard } from "./metric-card";
import { PageContent, PageHeading, StatusPill, Surface, type PillTone } from "./primitives";
import { RowActions, type RowActionMenuItem } from "./row-action-menu";
import { Select } from "./select";
import { useBillingActions } from "./use-billing-actions";

const proofStatusOptions: { value: ProofStatusFilter; label: string }[] = [
  { value: "pending_verification", label: "Needs review" },
  { value: "verified", label: "Verified" },
  { value: "rejected", label: "Rejected" },
  { value: "all", label: "All payments" },
];

const invoiceStatusOptions: { value: InvoiceStatusFilter; label: string }[] = [
  { value: "all", label: "All invoices" },
  { value: "unpaid", label: "Unpaid" },
  { value: "overdue", label: "Overdue" },
  { value: "paid", label: "Paid" },
  { value: "void", label: "Void" },
];

const invoiceTone: Record<InvoiceStatus, PillTone> = { unpaid: "warning", overdue: "danger", paid: "success", void: "neutral" };
const proofTone: Record<ProofItem["status"], PillTone> = { pending_verification: "warning", verified: "success", rejected: "danger" };
const proofLabel: Record<ProofItem["status"], string> = { pending_verification: "Needs review", verified: "Verified", rejected: "Rejected" };

const proofGrid = "md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.9fr)_44px]";
const invoiceGrid = "md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,0.9fr)_minmax(0,0.8fr)_90px_44px]";

function ProofActions({ proof, actions }: { proof: ProofItem; actions: ReturnType<typeof useBillingActions> }) {
  const pending = proof.status === "pending_verification";
  const items: RowActionMenuItem[] = [
    { label: "View receipt", onClick: () => actions.viewReceipt(proof), disabled: !proof.hasReceipt },
    { label: "Verify payment", tone: "success", onClick: () => actions.verify(proof), disabled: !pending },
    { label: "Reject payment", tone: "danger", dividerBefore: true, onClick: () => actions.reject(proof), disabled: !pending },
  ];
  return <RowActions label={`Actions for payment ${proof.reference}`} items={items} />;
}

function Cell({ label, className, children }: { label?: string; className?: string; children: ReactNode }) {
  return (
    <div className={cn("min-w-0", label && "grid grid-cols-[minmax(0,6.5rem)_minmax(0,1fr)] items-baseline gap-x-3 md:block", className)}>
      {label ? <span className="text-xs leading-[18px] text-muted md:hidden">{label}</span> : null}
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function ProofCells({ proof }: { proof: ProofItem }) {
  return (
    <>
      <Cell className="max-md:pb-1.5">
        {proof.applicationId ? (
          <Link href={`/admin/tenants/${proof.applicationId}`} className="block truncate font-semibold hover:text-burnt hover:underline">
            {proof.business}
          </Link>
        ) : (
          <span className="block truncate font-semibold">{proof.business}</span>
        )}
        <span className="block truncate text-xs text-muted">
          {proof.invoiceNumber} · {kindLabels[proof.kind]} · {proof.plan}
        </span>
      </Cell>
      <Cell label="Amount sent">
        <span className="block font-semibold">{formatCents(proof.amountCents)}</span>
        <span className="block text-xs text-muted">of {formatCents(balanceCents({ totalCents: proof.invoiceTotalCents, paidCents: proof.invoicePaidCents }))} owed</span>
      </Cell>
      <Cell label="Bank reference">
        <span className="block break-words">{proof.reference}</span>
        <span className="block text-xs text-muted">Sent {formatDay(proof.transferDate)}</span>
      </Cell>
      <Cell label="Status">
        <StatusPill tone={proofTone[proof.status]}>{proofLabel[proof.status]}</StatusPill>
        <span className="mt-1 block text-xs text-muted">{proof.status === "pending_verification" ? `Submitted ${formatDay(proof.submittedAt)}` : formatDay(proof.reviewedAt)}</span>
        {proof.status === "rejected" && proof.notes ? <span className="block break-words text-xs text-danger">{proof.notes}</span> : null}
      </Cell>
    </>
  );
}

function ProofsPanel({ initial }: { initial: ProofPage }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<ProofStatusFilter>("pending_verification");
  const [page, setPage] = useState(1);
  const searchId = useId();
  const { data, loading, error } = useServerPage(initial, { query, status, page }, proofPageAction);
  const actions = useBillingActions(data.now);
  const change = (apply: () => void) => {
    apply();
    setPage(1);
  };

  return (
    <Surface className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Icon name="card" className="size-[18px] text-glyph" />
          <h2 className="text-base font-semibold leading-[23px] text-body">Payment proofs</h2>
          <span className="rounded-full bg-wash px-2.5 py-1 text-xs font-semibold leading-4 text-body">{data.total.toLocaleString()}</span>
        </div>
        <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
          <label htmlFor={searchId} className="sr-only">
            Search payments
          </label>
          <SearchField id={searchId} value={query} onChange={(event) => change(() => setQuery(event.target.value))} placeholder="Business, invoice or reference" className="sm:w-[280px]" />
          <Select label="Filter by status" labelClassName="sr-only" value={status} onChange={(value) => change(() => setStatus(value))} options={proofStatusOptions} className="w-full sm:w-[180px]" />
        </div>
      </div>

      {error ? (
        <p role="alert" className="rounded-lg bg-danger-bg p-3 text-sm text-danger-dark">
          {error}
        </p>
      ) : null}

      <div className={cn("hidden border-b border-hairline px-1 text-xs leading-4 text-subtle md:grid md:items-center md:gap-4", proofGrid)}>
        <span className="py-3">Business and invoice</span>
        <span className="py-3">Amount sent</span>
        <span className="py-3">Bank reference</span>
        <span className="py-3">Status</span>
        <span className="py-3 text-right">Action</span>
      </div>

      {data.rows.length === 0 ? (
        <div role="status">
          <EmptyState compact title={status === "pending_verification" ? "Nothing to review" : "No payments"} description={status === "pending_verification" ? "New payment proofs show up here." : "No payments match your filters."} />
        </div>
      ) : (
        <ul aria-busy={loading} className={cn("flex flex-col", loading && "opacity-60")}>
          {data.rows.map((proof) => (
            <li key={proof.id} className="border-b border-hairline py-3 text-sm leading-5 last:border-b-0 md:border-b-0 md:border-t md:first:border-t-0">
              <div className={cn("flex flex-col gap-1.5 px-1 md:grid md:items-center md:gap-4", proofGrid)}>
                <ProofCells proof={proof} />
                <ProofActions proof={proof} actions={actions} />
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-xs leading-4 text-subtle">
          Showing {data.rows.length} of {data.total.toLocaleString()} · PHP
          {loading ? (
            <span role="status" className="flex items-center">
              <Spinner className="size-4 text-burnt" />
              <span className="sr-only">Loading…</span>
            </span>
          ) : null}
        </p>
        <Pager page={data.page} pages={data.pages} disabled={loading} onPage={setPage} />
      </div>
      {actions.dialogs}
    </Surface>
  );
}

function InvoiceMenu({ invoice, actions }: { invoice: InvoiceItem; actions: ReturnType<typeof useBillingActions> }) {
  const open = invoice.status === "unpaid" || invoice.status === "overdue";
  const items: RowActionMenuItem[] = [
    ...(invoice.applicationId ? [{ label: "View business", href: `/admin/tenants/${invoice.applicationId}` } satisfies RowActionMenuItem] : []),
    { label: "Extend due date", onClick: () => actions.extend(invoice), disabled: !open },
    { label: "Void invoice", tone: "danger", dividerBefore: true, onClick: () => actions.voidInvoice(invoice), disabled: !open || invoice.paidCents > 0 },
  ];
  return <RowActions label={`Actions for invoice ${invoice.number}`} items={items} />;
}

function InvoicesPanel({ initial }: { initial: InvoicePage }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<InvoiceStatusFilter>("all");
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const searchId = useId();
  const { data, loading, error } = useServerPage(initial, { query, status, page }, invoicePageAction);
  const actions = useBillingActions(data.now);
  const change = (apply: () => void) => {
    apply();
    setPage(1);
    setNote(null);
  };

  async function exportInvoices() {
    setNote(null);
    setExporting(true);
    const result = await invoiceExportAction({ query, status }).catch(() => null);
    setExporting(false);
    if (!result?.ok) {
      setNote(result?.error ?? "The export did not finish. Please try again.");
      return;
    }
    downloadCsv("fides-invoices.csv", invoicesCsv(result.value.invoices));
    if (result.value.total > result.value.invoices.length) setNote(`Only the newest ${EXPORT_LIMIT.toLocaleString()} of ${result.value.total.toLocaleString()} were exported.`);
  }

  return (
    <Surface className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Icon name="file" className="size-[18px] text-glyph" />
          <h2 className="text-base font-semibold leading-[23px] text-body">Invoices</h2>
          <span className="rounded-full bg-wash px-2.5 py-1 text-xs font-semibold leading-4 text-body">{data.total.toLocaleString()}</span>
        </div>
        <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
          <label htmlFor={searchId} className="sr-only">
            Search invoices
          </label>
          <SearchField id={searchId} value={query} onChange={(event) => change(() => setQuery(event.target.value))} placeholder="Business, email or invoice" className="sm:w-[260px]" />
          <Select label="Filter by status" labelClassName="sr-only" value={status} onChange={(value) => change(() => setStatus(value))} options={invoiceStatusOptions} className="w-full sm:w-[160px]" />
          <Button variant="secondary" size="form" onClick={() => void exportInvoices()} disabled={exporting || data.total === 0}>
            {exporting ? "Exporting…" : "Export"}
          </Button>
        </div>
      </div>

      {error || note ? (
        <p role="alert" className="rounded-lg bg-danger-bg p-3 text-sm text-danger-dark">
          {error ?? note}
        </p>
      ) : null}

      <div className={cn("hidden border-b border-hairline px-1 text-xs leading-4 text-subtle md:grid md:items-center md:gap-4", invoiceGrid)}>
        <span className="py-3">Invoice</span>
        <span className="py-3">Business</span>
        <span className="py-3">Amount</span>
        <span className="py-3">Due</span>
        <span className="py-3">Status</span>
        <span className="py-3 text-right">
          <span className="sr-only">Action</span>
        </span>
      </div>

      {data.rows.length === 0 ? (
        <div role="status">
          <EmptyState compact title="No invoices" description="No invoices match your filters." />
        </div>
      ) : (
        <ul aria-busy={loading} className={cn("flex flex-col", loading && "opacity-60")}>
          {data.rows.map((invoice) => (
            <li key={invoice.id} className="border-b border-hairline py-3 text-sm leading-5 last:border-b-0 md:border-b-0 md:border-t md:first:border-t-0">
              <div className={cn("flex flex-col gap-1.5 px-1 md:grid md:items-center md:gap-4", invoiceGrid)}>
                <Cell className="max-md:pb-1.5">
                  <span className="block truncate font-semibold">{invoice.number}</span>
                  <span className="block truncate text-xs text-muted">
                    {kindLabels[invoice.kind]} · {invoice.plan}
                  </span>
                </Cell>
                <Cell label="Business">
                  <span className="block truncate">{invoice.business}</span>
                  {invoice.pendingProofs > 0 ? <span className="block text-xs text-burnt">{invoice.pendingProofs} payment to review</span> : null}
                </Cell>
                <Cell label="Amount">
                  <span className="block font-semibold">{formatCents(invoice.totalCents)}</span>
                  {invoice.paidCents > 0 && invoice.status !== "paid" ? <span className="block text-xs text-muted">{formatCents(invoice.paidCents)} paid</span> : null}
                </Cell>
                <Cell label="Due">{formatDay(invoice.dueAt)}</Cell>
                <Cell label="Status">
                  <StatusPill tone={invoiceTone[invoice.status]}>{invoiceStatusLabels[invoice.status]}</StatusPill>
                </Cell>
                <InvoiceMenu invoice={invoice} actions={actions} />
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-xs leading-4 text-subtle">
          Showing {data.rows.length} of {data.total.toLocaleString()} · PHP · VAT included
          {loading ? (
            <span role="status" className="flex items-center">
              <Spinner className="size-4 text-burnt" />
              <span className="sr-only">Loading…</span>
            </span>
          ) : null}
        </p>
        <Pager page={data.page} pages={data.pages} disabled={loading} onPage={setPage} />
      </div>
      {actions.dialogs}
    </Surface>
  );
}

export function BillingScreen({ stats, proofs, invoices, initialTab = "proofs" }: { stats: BillingStats; proofs: ProofPage; invoices: InvoicePage; initialTab?: BillingTab }) {
  const [tab, setTab] = useState<BillingTab>(initialTab);
  const panelId = useId();
  const tabs: { tab: BillingTab; label: string }[] = [
    { tab: "proofs", label: `Payments to review${stats.toReview ? ` (${stats.toReview})` : ""}` },
    { tab: "invoices", label: "Invoices" },
  ];

  return (
    <PageContent>
      <PageHeading eyebrow="ACCOUNTS & BILLING" title="Billing" description="Check payment proofs, follow up on unpaid invoices and see what was collected." />

      <MetricGrid>
        <MetricCard featured label="Payments to review" value={stats.toReview} caption="Waiting for verification" icon="card" pressed={tab === "proofs"} onClick={() => setTab("proofs")} />
        <MetricCard label="Overdue invoices" value={stats.overdue} caption="Past the due date" icon="alert" onClick={() => setTab("invoices")} />
        <MetricCard label="Due within 7 days" value={stats.dueSoon} caption="Unpaid and coming up" icon="clock" onClick={() => setTab("invoices")} />
        <MetricCard label="Collected this month" value={formatCents(stats.collectedCents)} caption="Verified payments" icon="check-circle" />
      </MetricGrid>

      <div role="tablist" aria-label="Billing" className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
        {tabs.map((item) => (
          <button
            key={item.tab}
            type="button"
            role="tab"
            id={`${panelId}-${item.tab}`}
            aria-selected={tab === item.tab}
            aria-controls={panelId}
            onClick={() => setTab(item.tab)}
            className={cn(
              "min-h-11 py-1.5 leading-[18px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burnt/40",
              tab === item.tab ? "font-semibold text-burnt" : "text-muted hover:text-ink"
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div id={panelId} role="tabpanel" aria-labelledby={`${panelId}-${tab}`}>
        {tab === "proofs" ? <ProofsPanel initial={proofs} /> : <InvoicesPanel initial={invoices} />}
      </div>
    </PageContent>
  );
}
