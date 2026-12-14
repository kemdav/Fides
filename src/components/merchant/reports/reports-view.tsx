"use client";

import { useState } from "react";
import type { ReactElement } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { PageContent, PageHeading } from "@/components/admin/primitives";
import { Button, buttonClasses } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import { cn } from "@/lib/utils";
import { Spinner } from "@/components/ui/spinner";
import { useServerPage } from "@/components/ui/use-server-page";
import { reportSummaryAction } from "@/app/actions/reports";
import { SOURCE_LABELS, type ReportBranch, type ReportSummary, type SourceFilter } from "@/features/reports/model";
import { rangeLabel, branchOptions } from "./report-data";
import type { DateRange } from "./report-data";
import { exportRows } from "./report-export";
import type { CsvRow } from "./report-export";
import { BusinessReport, OperationalReport, OUTCOMES } from "./report-panels";
import { DateRangeFilter, SegmentedControl, fieldLabel } from "./report-ui";
import { ExportConfirmation, ReportExportDialog } from "./report-export-dialog";
import type { ExportFormat, ExportSection } from "./report-export-dialog";
import styles from "./reports.module.css";

const modes = [{ value: "operational", label: "Operational reports" }, { value: "business", label: "Business reports" }] as const;
const sources = [
  { value: "all", label: "All sources" },
  { value: "online", label: SOURCE_LABELS.online },
  { value: "walkIn", label: SOURCE_LABELS.walkIn },
  { value: "phone", label: SOURCE_LABELS.phone },
] as const;

type Mode = (typeof modes)[number]["value"];

function reportRows(mode: Mode, result: ReportSummary, section: ExportSection): CsvRow[] {
  const { range, source } = result;
  const rows: CsvRow[] = [
    [mode === "business" ? "Business Report" : "Operational Report"],
    ["Start date", range.start, "End date", range.end, "Timezone", "Asia/Manila"],
    ["Booking source", source === "all" ? "All sources" : SOURCE_LABELS[source]],
    [],
    ["Outcome", "Count"],
    ...OUTCOMES.map(({ id, label }) => [label, result.counts[id]]),
  ];
  if (mode === "business") {
    rows.push(["Gross sales (PHP)", result.gross / 100]);
    if (result.commissionsIncluded) rows.push(["Earned commissions (PHP)", result.commissions / 100]);
    rows.push([], ["Month", "Gross sales (PHP)"], ...result.trend.map((point) => [point.key.slice(0, 7), point.gross / 100]));
    if (section === "all") {
      const extra = result.commissionsIncluded;
      rows.push([], ["Staff", "Services rendered", "Service revenue (PHP)", ...(extra ? ["Commission rule", "Earned commission (PHP)"] : [])]);
      rows.push(
        ...result.staff
          .filter((member) => member.quantity > 0)
          .map((member) => [member.name, member.quantity, member.revenue / 100, ...(extra ? [member.rule, member.commission / 100] : [])])
      );
    }
  } else {
    rows.push(["Active staff", result.staff.filter((member) => member.counts.completed > 0).length]);
    rows.push(
      [],
      ["Booking source", "Completed", "Gross (PHP)"],
      ...result.bySource.map((item) => [SOURCE_LABELS[item.source], item.count, item.gross / 100])
    );
    rows.push([], ["Date", "Online", "Walk-in", "Phone", "Total"]);
    rows.push(...result.daily.map((day) => [day.day, day.split.online, day.split.walkIn, day.split.phone, day.total]));
    if (section === "all") {
      rows.push([], ["Staff member", "Completed", "Cancelled", "No-show"]);
      rows.push(...result.staff.map(({ name, counts }) => [name, counts.completed, counts.cancelled, counts.noShow]));
      rows.push(["Total", result.counts.completed, result.counts.cancelled, result.counts.noShow]);
    }
  }
  return rows;
}

export function ReportsView({
  slug,
  tenantId,
  branches,
  canChangePlan,
  initialMode,
  initial,
  defaults,
}: {
  slug: string;
  tenantId: string;
  branches: readonly ReportBranch[];
  canChangePlan: boolean;
  initialMode: Mode;
  initial: ReportSummary;
  defaults: { operational: DateRange; business: DateRange };
}): ReactElement {
  const [mode, setMode] = useState(initialMode);
  const [branch, setBranch] = useState("all");
  const branchId = branch === "all" ? null : branch;
  const [operationalRange, setOperationalRange] = useState(defaults.operational);
  const [draftRange, setDraftRange] = useState(defaults.business);
  const [draftSource, setDraftSource] = useState<SourceFilter>("all");
  const [applied, setApplied] = useState<{ range: DateRange; source: SourceFilter }>({ range: defaults.business, source: "all" });
  const [exportOpen, setExportOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [summaryOnly, setSummaryOnly] = useState(false);
  const business = mode === "business";
  const range = business ? applied.range : operationalRange;
  const source = business ? applied.source : "all";
  const { data: summary, loading, error, retry } = useServerPage(
    initial,
    { tenantId, mode, start: range.start, end: range.end, source, branchId },
    reportSummaryAction
  );
  // figures for another period or source are never shown under this one's name
  const current = summary.range.start === range.start && summary.range.end === range.end && summary.source === source && summary.branchId === branchId;
  const sourceLabel = source === "all" ? "All sources" : SOURCE_LABELS[source];
  const reportsPath = `/${encodeURIComponent(slug)}/dashboard/reports`;
  const branchLabel = branchOptions(branches).find((option) => option.value === branch)?.label ?? "All branches";
  const scope = `${rangeLabel(range)} · ${sourceLabel}${branches.length > 1 ? ` · ${branchLabel}` : ""}`;
  const branchFilter = branches.length > 1 ? (
    <div className="col-span-2 min-w-0 sm:col-span-1 sm:w-48">
      <label htmlFor="report-branch" className={fieldLabel}>Branch</label>
      <SelectField id="report-branch" options={branchOptions(branches)} value={branch} onChange={setBranch} compact />
    </div>
  ) : null;

  function runExport(format: ExportFormat, section: ExportSection): void {
    if (format === "csv") {
      exportRows(`${mode}-report-${range.start}-${range.end}.csv`, reportRows(mode, summary, section));
      setExportOpen(false);
    } else {
      flushSync(() => {
        setExportOpen(false);
        setSummaryOnly(section === "summary");
      });
      try {
        window.print();
      } finally {
        setSummaryOnly(false);
      }
    }
    setConfirmation("Report Export Prepared");
  }

  return (
    <div className={cn(summaryOnly && styles.summaryOnly)}>
      <PageContent>
        <PageHeading
          title="Reports"
          description="Sales, appointment outcomes and staff commissions · Asia/Manila"
          actions={<Button variant="outline" className="rounded-lg border-line bg-white" disabled={!current || loading} onClick={() => setExportOpen(true)}>Export report</Button>}
        />
        <div data-tutorial-target="business-reports" className="flex flex-wrap items-end justify-between gap-3 print:hidden">
          <SegmentedControl label="Report type" options={modes} value={mode} onChange={setMode} />
          {business ? (
            <div className="grid w-full min-w-0 grid-cols-2 gap-3 sm:w-auto xl:flex xl:flex-wrap xl:items-end">
              {branchFilter}
              <div className="col-span-2 min-w-0 sm:col-span-1 xl:w-45"><DateRangeFilter key="business" value={draftRange} onChange={setDraftRange} /></div>
              <div className="col-span-2 min-w-0 sm:col-span-1 xl:w-48">
                <label htmlFor="report-booking-source" className={fieldLabel}>Booking source</label>
                <SelectField id="report-booking-source" options={sources} value={draftSource} onChange={setDraftSource} compact />
              </div>
              <Button variant="outline" className="h-11 self-end rounded-lg border-hairline bg-white px-2 sm:px-4" onClick={() => setApplied({ range: draftRange, source: draftSource })}>Apply filters</Button>
              <Link href={`${reportsPath}/bir`} className={buttonClasses({ variant: "brand", className: "h-11 self-end rounded-lg px-2 sm:px-4" })}>BIR Sales Journal</Link>
            </div>
          ) : (
            <div className="grid w-full min-w-0 grid-cols-2 gap-3 sm:flex sm:w-auto sm:items-end">
              {branchFilter}
              <div className="col-span-2 min-w-0 sm:w-48"><DateRangeFilter key="operational" placement="end" value={operationalRange} onChange={setOperationalRange} /></div>
            </div>
          )}
        </div>
        <p className="hidden text-sm print:block">{business ? "Business reports" : "Operational reports"} · {scope}</p>

        {error ? (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-danger-bg p-3 text-sm text-danger-dark">
            <p>{error}</p>
            <Button variant="outline" size="sm" onClick={retry}>
              Try again
            </Button>
          </div>
        ) : null}
        {!current ? (
          error ? null : (
            <p role="status" className="flex items-center justify-center gap-2 py-10 text-sm text-muted">
              <Spinner className="size-5 text-burnt" />
              Loading the report…
            </p>
          )
        ) : business ? (
          <BusinessReport summary={summary} sourceLabel={sourceLabel} plan={{ basePath: `/${slug}`, canChangePlan }} />
        ) : (
          <OperationalReport summary={summary} />
        )}
      </PageContent>
      {exportOpen && <ReportExportDialog mode={business ? "Business" : "Operational"} scope={scope} onClose={() => setExportOpen(false)} onExport={runExport} />}
      {confirmation && <ExportConfirmation title={confirmation} onClose={() => setConfirmation("")} />}
    </div>
  );
}
