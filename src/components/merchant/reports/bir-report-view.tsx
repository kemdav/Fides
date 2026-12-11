"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { ReactElement } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { ledgerExportAction, ledgerPageAction, updateReportTaxClassificationAction } from "@/app/actions/reports";
import { Icon } from "@/components/admin/icon";
import { PageContent, PageHeading, StatusPill, type PillTone } from "@/components/admin/primitives";
import { Button, buttonClasses } from "@/components/ui/button";
import { Input, inputClasses } from "@/components/ui/input";
import { Pager } from "@/components/ui/pager";
import { SelectField } from "@/components/ui/select-field";
import { Spinner } from "@/components/ui/spinner";
import { useServerPage } from "@/components/ui/use-server-page";
import {
  BOOKS,
  LEDGER_PAGE_SIZE,
  METHOD_LABELS,
  QUARTERS,
  quarterState,
  type BookType,
  type LedgerPage,
  type LedgerQuery,
  type LedgerRow,
  type LedgerSetup,
  type PaymentChannel,
  type Quarter,
  type ReportBranch,
  type TaxClass,
} from "@/features/reports/model";
import { cn } from "@/lib/utils";
import { branchOptions, decimalMoney } from "./report-data";
import { BirLedgerTable, ledgerCsvRows } from "./bir-ledger-table";
import { exportRows } from "./report-export";
import { ExportConfirmation } from "./report-export-dialog";
import { FilterPopover, ReportCard, ReportTable, SegmentedControl, fieldLabel, numeric } from "./report-ui";
import { ReportReceiptModal } from "./report-receipt-modal";
import styles from "./reports.module.css";

const methods: { value: PaymentChannel | "all"; label: string }[] = [
  { value: "all", label: "All methods" },
  ...(Object.keys(METHOD_LABELS) as PaymentChannel[]).map((value) => ({ value, label: METHOD_LABELS[value] })),
];

const quarterStates: Record<ReturnType<typeof quarterState>, { label: string; tone: PillTone }> = {
  closed: { label: "Closed period", tone: "success" },
  current: { label: "In progress", tone: "warning" },
  upcoming: { label: "Not started", tone: "info" },
};

function QuarterlyConsolidation({ quarters, year, today, period, showTax, onSelect }: {
  quarters: LedgerPage["quarters"];
  year: number;
  today: string;
  period: Quarter;
  showTax: boolean;
  onSelect: (quarter: Quarter) => void;
}): ReactElement {
  return (
    <ReportCard title={`Quarterly Consolidation · ${year}`}>
      <div className="mt-4">
        <ReportTable label="Quarterly consolidation" stack>
          <thead><tr>
            <th scope="col">Quarter</th>
            <th scope="col" className={numeric}>Gross sales (PHP)</th>
            <th scope="col" className={numeric}>Recorded tax (PHP)</th>
            <th scope="col" className={numeric}>Records</th>
            <th scope="col" className="text-right">Status</th>
          </tr></thead>
          <tbody>
            {QUARTERS.map((item) => {
              const totals = quarters.find((entry) => entry.quarter === item.quarter);
              const state = quarterStates[quarterState(year, item.quarter, today)];
              return (
                <tr key={item.quarter} className={cn("relative hover:bg-mist", item.quarter === period && "bg-info-bg")}>
                  <th scope="row">
                    <Button variant="ghost" aria-pressed={item.quarter === period} className="h-auto min-h-10 px-0 text-left font-semibold whitespace-normal hover:bg-transparent after:absolute after:inset-0 after:cursor-pointer" onClick={() => onSelect(item.quarter)}>
                      {item.label} · {item.months}
                    </Button>
                  </th>
                  <td className={numeric} data-label="Gross sales (PHP)">{decimalMoney(totals?.gross ?? 0)}</td>
                  <td className={numeric} data-label="Recorded tax (PHP)">{decimalMoney(showTax ? (totals?.vat ?? 0) : 0)}</td>
                  <td className={numeric} data-label="Records">{totals?.records ?? 0}</td>
                  <td className="text-right" data-label="Status">
                    <StatusPill tone={state.tone} className="rounded-full">{state.label}</StatusPill>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </ReportTable>
      </div>
    </ReportCard>
  );
}

function BranchConsolidation({ branches, showTax, onSelect }: {
  branches: LedgerPage["branches"];
  showTax: boolean;
  onSelect: (branchId: string) => void;
}): ReactElement {
  return (
    <ReportCard title="Consolidation by Branch">
      <p className="mt-1 text-sm text-muted print:hidden">The same quarter and book for each branch. Together they make up the consolidated figures above.</p>
      <div className="mt-4">
        <ReportTable label="Consolidation by branch" stack>
          <thead><tr>
            <th scope="col">Branch</th>
            <th scope="col" className={numeric}>Gross sales (PHP)</th>
            <th scope="col" className={numeric}>Recorded tax (PHP)</th>
            <th scope="col" className={numeric}>Records</th>
          </tr></thead>
          <tbody>
            {branches.map((item) => (
              <tr key={item.branchId ?? "none"} className="relative hover:bg-mist">
                <th scope="row">
                  {item.branchId ? (
                    <Button variant="ghost" className="h-auto min-h-10 px-0 text-left font-semibold whitespace-normal hover:bg-transparent after:absolute after:inset-0 after:cursor-pointer" onClick={() => item.branchId && onSelect(item.branchId)}>
                      {item.name}
                    </Button>
                  ) : item.name}
                </th>
                <td className={numeric} data-label="Gross sales (PHP)">{decimalMoney(item.gross)}</td>
                <td className={numeric} data-label="Recorded tax (PHP)">{decimalMoney(showTax ? item.vat : 0)}</td>
                <td className={numeric} data-label="Records">{item.records}</td>
              </tr>
            ))}
          </tbody>
        </ReportTable>
      </div>
    </ReportCard>
  );
}

export function BirReportView({ slug, tenantId, setup, initialQuery, initial, branches }: {
  slug: string;
  tenantId: string;
  branches: readonly ReportBranch[];
  setup: LedgerSetup;
  initialQuery: LedgerQuery;
  initial: LedgerPage;
}): ReactElement {
  const [filters, setFilters] = useState(initialQuery);
  const [page, setPage] = useState(1);
  const [tax, setTax] = useState<TaxClass>(setup.taxClassification);
  const [receipt, setReceipt] = useState<LedgerRow | null>(null);
  const [printRows, setPrintRows] = useState<LedgerRow[] | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState("");
  const receiptTrigger = useRef<HTMLButtonElement>(null);
  const bookId = useId();
  const periodId = useId();
  const methodId = useId();
  const categoryId = useId();
  const branchId = useId();
  const branchChoices = branchOptions(branches);
  const branchLabel = branchChoices.find((option) => option.value === (filters.branchId ?? "all"))?.label ?? "All branches";
  const { data, loading, error } = useServerPage(initial, { tenantId, ...filters, page }, ledgerPageAction);
  const reportPath = `/${encodeURIComponent(slug)}/dashboard/reports`;
  const bookLabel = BOOKS.find((item) => item.value === filters.book)?.label ?? "Sales Journal";
  const thisYear = Number(setup.today.slice(0, 4));
  // last year stays available for filing in january
  const periods = [thisYear, thisYear - 1].flatMap((year) =>
    QUARTERS.map((item) => ({ value: `${year}-${item.quarter}`, label: `${item.label} ${year}` }))
  );
  const categories = [{ value: "all", label: "All categories" }, ...setup.categories.map((name) => ({ value: name, label: name }))];
  const taxes = [{ value: "nonVat", label: "Non-VAT" }, { value: "vat", label: `VAT (${setup.vatRate}%)` }] as const;
  const first = data.total ? (data.page - 1) * LEDGER_PAGE_SIZE + 1 : 0;
  const recordCount = data.total ? `Showing ${first}–${first + data.rows.length - 1} of ${data.total.toLocaleString()} records` : "Showing 0 records";

  useEffect(() => {
    if (!receipt) receiptTrigger.current?.focus();
  }, [receipt]);

  function change(next: Partial<LedgerQuery>): void {
    setFilters((current) => ({ ...current, ...next }));
    setPage(1);
    setProblem(null);
  }

  function changeTax(next: TaxClass): void {
    const previous = tax;
    setTax(next);
    setProblem(null);
    if (!setup.canSaveTaxClass) return;
    void updateReportTaxClassificationAction({ tenantId, taxClass: next })
      .then((result) => {
        if (!result.ok) {
          setTax(previous);
          setProblem(result.error);
        }
      })
      .catch(() => {
        setTax(previous);
        setProblem("Tax classification could not be saved. Please try again.");
      });
  }

  /** the whole period, not only the page on screen */
  async function everything(): Promise<LedgerRow[] | null> {
    setPreparing(true);
    setProblem(null);
    const result = await ledgerExportAction({ tenantId, ...filters }).catch(() => null);
    setPreparing(false);
    if (!result?.ok) {
      setProblem(result?.error ?? "The export did not finish. Please try again.");
      return null;
    }
    if (result.value.total > result.value.rows.length) {
      setProblem(`Only ${result.value.rows.length.toLocaleString()} of ${result.value.total.toLocaleString()} entries fit in one export. Filter to narrow it.`);
    }
    return result.value.rows;
  }

  async function exportCsv(): Promise<void> {
    const rows = await everything();
    if (!rows) return;
    const name = filters.book === "sales" ? "sales-journal" : "cash-receipts-book";
    const branchPart = filters.branchId ? `-${branchLabel.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}` : "";
    exportRows(`${name}${branchPart}-${filters.year}-Q${filters.quarter}.csv`, ledgerCsvRows(rows, tax));
    setConfirmation("CSV Export Prepared");
  }

  async function print(): Promise<void> {
    const rows = await everything();
    if (!rows) return;
    flushSync(() => setPrintRows(rows));
    window.print();
    setPrintRows(null);
    setConfirmation("Printable Column Sheet Prepared");
  }

  return (
    <div className={styles.ledgerPrint}>
      <PageContent>
        <Link href={`${reportPath}?view=business`} className={buttonClasses({ variant: "ghost", className: "w-fit text-burnt print:hidden" })}>
          <Icon name="arrow-left" className="size-4" /> Back to reports
        </Link>
        <PageHeading
          title="BIR Report View"
          description="Review sales records and prepare a columnar export for internal filing."
          actions={
            <div className="flex flex-wrap gap-2 print:hidden">
              <Button variant="outline" className="rounded-lg border-hairline bg-white" disabled={!data.total || preparing || loading} onClick={() => void exportCsv()}>
                {preparing ? "Preparing…" : "Export CSV"}
              </Button>
              <Button variant="brand" className="rounded-lg" disabled={preparing || loading} onClick={() => void print()}>Print / PDF</Button>
            </div>
          }
        />
        <div className="rounded-xl border border-info/10 bg-info-bg p-4 text-sm leading-relaxed text-info sm:p-5">
          <Icon name="alert" className="mr-2 inline size-5 align-text-bottom" />
          <strong>BIR compliance notice:</strong>{" "}Fides is an operational management and record consolidation tool. Generated books and quarterly tax summaries are provided for internal reference and filing preparation only. Fides does not transmit electronic returns directly to the Bureau of Internal Revenue.
        </div>
        {error || problem ? (
          <p role="alert" className="rounded-lg bg-danger-bg p-3 text-sm text-danger-dark print:hidden">
            {error ?? problem}
          </p>
        ) : null}
        <ReportCard title={bookLabel}>
          <p className="mt-1 text-sm text-muted print:hidden">
            {filters.book === "sales" ? "Completed appointments, paid or not." : "Payments received. Refunded and voided payments are left out."}
          </p>
          <div className="mt-4 grid min-w-0 items-end gap-3 sm:grid-cols-2 xl:flex xl:flex-wrap">
            <div className="min-w-0 xl:w-46 print:hidden">
              <label htmlFor={bookId} className={fieldLabel}>Book type</label>
              <SelectField id={bookId} compact value={filters.book} options={[...BOOKS]} onChange={(value: BookType) => change({ book: value })} />
            </div>
            {branches.length > 1 ? (
              <div className="min-w-0 xl:w-46 print:hidden">
                <label htmlFor={branchId} className={fieldLabel}>Branch</label>
                <SelectField id={branchId} compact value={filters.branchId ?? "all"} options={branchChoices} onChange={(value) => change({ branchId: value === "all" ? null : value })} />
              </div>
            ) : null}
            <div className="min-w-0 xl:w-36 print:hidden">
              <label htmlFor={periodId} className={fieldLabel}>Period</label>
              <SelectField
                id={periodId}
                compact
                value={`${filters.year}-${filters.quarter}`}
                options={periods}
                onChange={(value) => change({ year: Number(value.slice(0, 4)), quarter: Number(value.slice(5)) as Quarter })}
              />
            </div>
            <div className="min-w-0 print:hidden">
              <span className={fieldLabel}>Tax classification</span>
              <SegmentedControl label="Tax classification" options={taxes} value={tax} onChange={changeTax} />
            </div>
            <div className="relative min-w-0 flex-1 xl:min-w-56 print:hidden">
              <Icon name="search" className="pointer-events-none absolute left-3 top-3.5 size-4 text-glyph" />
              <Input unstyled type="search" maxLength={80} aria-label="Search customer or receipt" placeholder="Search customer or receipt..." value={filters.search} onChange={(event) => change({ search: event.target.value })} className={cn(inputClasses(), "h-11 border-hairline pl-9 font-normal placeholder:font-normal")} />
            </div>
            <div className="min-w-0 xl:w-32 print:hidden">
              <FilterPopover label="Filters" filterIcon active={filters.method !== "all" || filters.category !== "all"}>
                {(close) => (
                  <div className="grid gap-3">
                    <div>
                      <label htmlFor={methodId} className={fieldLabel}>Payment method</label>
                      <SelectField id={methodId} compact options={methods} value={filters.method} onChange={(value) => change({ method: value })} />
                    </div>
                    <div>
                      <label htmlFor={categoryId} className={fieldLabel}>Service category</label>
                      <SelectField id={categoryId} compact options={categories} value={filters.category} onChange={(value) => change({ category: value })} />
                    </div>
                    <Button variant="outline" onClick={() => {
                      change({ method: "all", category: "all" });
                      close();
                    }}>Reset filters</Button>
                  </div>
                )}
              </FilterPopover>
            </div>
            <p className="hidden text-sm print:block">{branches.length > 1 ? `${branchLabel} · ` : ""}Q{filters.quarter} {filters.year} · {tax === "vat" ? `VAT (${setup.vatRate}%)` : "Non-VAT"} · Asia/Manila</p>
          </div>
          <BirLedgerTable
            rows={printRows ?? data.rows}
            totals={data.totals}
            label={bookLabel}
            tax={tax}
            sort={filters.sort}
            onSort={() => change({ sort: filters.sort === "newest" ? "oldest" : "newest" })}
            onReceipt={(record, trigger) => {
              receiptTrigger.current = trigger;
              setReceipt(record);
            }}
          />
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-muted print:hidden">
            <p role="status" className="flex items-center gap-2">
              {recordCount}
              {loading ? <Spinner className="size-4 text-burnt" /> : null}
            </p>
            <Pager page={data.page} pages={data.pages} disabled={loading} onPage={setPage} />
          </div>
        </ReportCard>
        <QuarterlyConsolidation
          quarters={data.quarters}
          year={filters.year}
          today={setup.today}
          period={filters.quarter}
          showTax={tax === "vat"}
          onSelect={(quarter) => {
            change({ quarter });
            document.getElementById(periodId)?.focus();
          }}
        />
        {data.branches.length ? (
          <BranchConsolidation
            branches={data.branches}
            showTax={tax === "vat"}
            onSelect={(id) => {
              change({ branchId: id });
              document.getElementById(branchId)?.focus();
            }}
          />
        ) : null}
        {receipt && <ReportReceiptModal receipt={receipt} book={data.book} tax={tax} vatRate={setup.vatRate} onClose={() => setReceipt(null)} />}
        {confirmation && <ExportConfirmation title={confirmation} onClose={() => setConfirmation("")} />}
      </PageContent>
    </div>
  );
}
