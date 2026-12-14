import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { formatTimeManila } from "@/lib/date-utils";
import { viewerBranches } from "@/features/branches/service";
import { hasPlanFeature } from "@/features/plans/limits";
import { ServiceError } from "@/lib/applications/errors";
import { logWarn } from "@/lib/log";
import { manilaDateKey } from "@/lib/manila";
import { formatStaffCommission } from "@/lib/merchant/staff-profile";
import { readPaged } from "@/lib/paging";
import { searchTerm } from "@/lib/search";
import {
  LEDGER_EXPORT_LIMIT,
  LEDGER_PAGE_SIZE,
  METHOD_LABELS,
  QUARTERS,
  buildReportSummary,
  quarterRange,
  taxClassToDb,
  trendMonths,
  type BookingSource,
  type DateRange,
  type LedgerPage,
  type LedgerQuery,
  type LedgerRow,
  type LedgerSetup,
  type PaymentChannel,
  type ReportBranch,
  type ReportSummary,
  type SourceFilter,
  type TaxClass,
} from "./model";
import {
  readLedgerBranchTotals,
  readLedgerQuarterTotals,
  readLedgerRows,
  readLedgerSetup,
  readLedgerTotals,
  readStaffMembers,
  readSummary,
  writeTaxClassification,
  type LedgerFilter,
  type LedgerRowRecord,
} from "./queries";

// callers must have checked that the user may see this business's figures: owners and admins only

const DB_SOURCE: Record<BookingSource, string> = { online: "online", walkIn: "walk_in", phone: "phone" };

export { trendMonths };

/** the branches the viewer can filter reports by */
export async function loadReportBranches(tenantId: string, userId: string): Promise<ReportBranch[]> {
  return viewerBranches(tenantId, userId);
}

/** refuses a branch outside the viewer's reach. row security would only hide its figures, this says why */
export async function assertReportBranch(tenantId: string, userId: string, branchId: string | null): Promise<void> {
  if (!branchId) return;
  const branches = await viewerBranches(tenantId, userId);
  if (!branches.some((branch) => branch.id === branchId)) throw new ServiceError("You do not have access to that branch.", 403);
}

export async function loadReportSummary(
  supabase: SupabaseClient,
  tenantId: string,
  { start, end, source, mode, branchId }: DateRange & { source: SourceFilter; mode: "operational" | "business"; branchId: string | null }
): Promise<ReportSummary> {
  const months = trendMonths(end);
  const [document, members, commissionsIncluded] = await Promise.all([
    readSummary(supabase, {
      tenantId,
      branchId,
      from: start,
      to: end,
      source: source === "all" ? null : DB_SOURCE[source],
      trendFrom: mode === "business" ? (months[0] ?? null) : null,
    }),
    readStaffMembers(supabase, tenantId),
    hasPlanFeature(tenantId, "reports_commissions"),
  ]);

  return buildReportSummary({
    range: { start, end },
    source,
    branchId,
    months,
    document,
    commissionsIncluded,
    members: members.map((member) => ({
      id: member.id,
      fullName: member.full_name,
      commissionRule: formatStaffCommission(member.commission_type, member.commission_value),
      active: member.active,
    })),
  });
}

function ledgerFilter(tenantId: string, query: LedgerQuery): LedgerFilter {
  const range = quarterRange(query.year, query.quarter);
  return {
    tenantId,
    branchId: query.branchId,
    book: query.book,
    from: range.start,
    to: range.end,
    method: query.method === "all" ? null : query.method,
    category: query.category === "all" ? null : query.category,
    term: searchTerm(query.search),
  };
}

const isChannel = (value: string): value is PaymentChannel => value in METHOD_LABELS;

function toRow(row: LedgerRowRecord): LedgerRow {
  return {
    id: row.id,
    day: row.day,
    time: formatTimeManila(row.occurred_at),
    customer: row.customer,
    reference: row.reference,
    service: row.service,
    quantity: row.quantity,
    method: isChannel(row.method) ? METHOD_LABELS[row.method] : row.method,
    category: row.category,
    staff: row.staff_name ?? "Unassigned",
    grossCents: row.gross_cents,
    vatCents: row.vat_cents,
  };
}

/** one line per branch for the quarter's whole book, so the consolidated figure can be traced back */
async function branchBreakdown(supabase: SupabaseClient, filter: LedgerFilter, branches: readonly ReportBranch[]): Promise<LedgerPage["branches"]> {
  if (filter.branchId || branches.length < 2) return [];
  let rows: Awaited<ReturnType<typeof readLedgerBranchTotals>> = [];
  try {
    rows = await readLedgerBranchTotals(supabase, { tenantId: filter.tenantId, book: filter.book, from: filter.from, to: filter.to });
  } catch (error) {
    logWarn("reports.branch-totals-fallback", error);
    return [];
  }
  const totals = new Map(rows.map((row) => [row.branch_id, row]));
  const named: LedgerPage["branches"] = branches.map((branch) => {
    const row = totals.get(branch.id);
    return {
      branchId: branch.id,
      name: branch.active ? branch.name : `${branch.name} (closed)`,
      records: row?.records ?? 0,
      gross: row?.gross_cents ?? 0,
      vat: row?.vat_cents ?? 0,
    };
  });
  // a payment recorded without an appointment has no branch; it still belongs in the consolidated total
  const loose = totals.get(null);
  return loose ? [...named, { branchId: null, name: "No branch", records: loose.records, gross: loose.gross_cents, vat: loose.vat_cents }] : named;
}

async function loadQuarterTotals(
  supabase: SupabaseClient,
  tenantId: string,
  query: LedgerQuery
): Promise<LedgerPage["quarters"]> {
  try {
    const quarterRows = await readLedgerQuarterTotals(supabase, {
      tenantId,
      book: query.book,
      year: query.year,
      branchId: query.branchId,
    });
    const byQuarter = new Map(quarterRows.map((row) => [row.quarter, row]));
    return QUARTERS.map(({ quarter }) => {
      const row = byQuarter.get(quarter);
      return {
        quarter,
        records: row?.records ?? 0,
        gross: row?.gross_cents ?? 0,
        vat: row?.vat_cents ?? 0,
      };
    });
  } catch (error) {
    // a deployment may serve this page before the consolidated quarter RPC migration is applied
    logWarn("reports.quarter-totals-fallback", error);
    return Promise.all(
      QUARTERS.map(async ({ quarter }) => {
        const row = await readLedgerTotals(
          supabase,
          ledgerFilter(tenantId, { ...query, quarter, method: "all", category: "all", search: "" })
        );
        return { quarter, records: row.records, gross: row.gross_cents, vat: row.vat_cents };
      })
    );
  }
}

export async function loadLedgerPage(
  supabase: SupabaseClient,
  tenantId: string,
  query: LedgerQuery & { page: number },
  branches: readonly ReportBranch[] = []
): Promise<LedgerPage> {
  const filter = ledgerFilter(tenantId, query);
  const hasListFilter = query.method !== "all" || query.category !== "all" || query.search.trim() !== "";
  // await all summary queries together so no rejection goes unhandled while paging
  const [quarters, filteredSum, branchTotals] = await Promise.all([
    loadQuarterTotals(supabase, tenantId, query),
    hasListFilter ? readLedgerTotals(supabase, filter) : Promise.resolve(null),
    branchBreakdown(supabase, filter, branches),
  ]);
  const matchingQuarter = quarters.find((item) => item.quarter === query.quarter);
  const sum = filteredSum
    ? { records: filteredSum.records, gross: filteredSum.gross_cents, vat: filteredSum.vat_cents }
    : (matchingQuarter ?? { records: 0, gross: 0, vat: 0 });
  const result = await readPaged(
    query.page,
    LEDGER_PAGE_SIZE,
    async () => sum.records,
    (first, last) => readLedgerRows(supabase, filter, query.sort === "newest", first, last)
  );
  return {
    ...result,
    book: query.book,
    rows: result.rows.map(toRow),
    totals: { gross: sum.gross, vat: sum.vat },
    quarters,
    branches: branchTotals,
  };
}

/** every matching entry, for the csv file and the printed sheet */
export async function loadLedgerExport(supabase: SupabaseClient, tenantId: string, query: LedgerQuery): Promise<{ rows: LedgerRow[]; total: number }> {
  const filter = ledgerFilter(tenantId, query);
  const { records } = await readLedgerTotals(supabase, filter);
  const rows: LedgerRow[] = [];
  // the api returns at most 1000 rows per request
  for (let first = 0; first < Math.min(records, LEDGER_EXPORT_LIMIT); first += 1000) {
    const batch = await readLedgerRows(supabase, filter, query.sort === "newest", first, Math.min(first + 1000, records, LEDGER_EXPORT_LIMIT) - 1);
    rows.push(...batch.map(toRow));
  }
  return { rows, total: records };
}

export async function loadLedgerSetup(
  supabase: SupabaseClient,
  tenantId: string,
  canSaveTaxClass = false
): Promise<LedgerSetup> {
  return { today: manilaDateKey(new Date()), canSaveTaxClass, ...(await readLedgerSetup(supabase, tenantId)) };
}

export async function saveTaxClassification(
  supabase: SupabaseClient,
  tenantId: string,
  taxClass: TaxClass
): Promise<TaxClass> {
  await writeTaxClassification(supabase, tenantId, taxClassToDb(taxClass));
  return taxClass;
}
