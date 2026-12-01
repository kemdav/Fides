import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { formatTimeManila } from "@/lib/date-utils";
import { hasPlanFeature } from "@/features/plans/limits";
import { manilaDateKey } from "@/lib/manila";
import { formatStaffCommission } from "@/lib/merchant/staff-profile";
import { readPaged } from "@/lib/paging";
import { searchTerm } from "@/lib/search";
import {
  LEDGER_EXPORT_LIMIT,
  LEDGER_PAGE_SIZE,
  METHOD_LABELS,
  QUARTERS,
  SOURCES,
  quarterRange,
  type BookingSource,
  type DateRange,
  type LedgerPage,
  type LedgerQuery,
  type LedgerRow,
  type LedgerSetup,
  type Outcome,
  type PaymentChannel,
  type ReportSummary,
  type SourceFilter,
} from "./model";
import { readLedgerRows, readLedgerSetup, readLedgerTotals, readStaffMembers, readSummary, type LedgerFilter } from "./queries";

// callers must have checked that the user may see this business's figures: owners and admins only

const DB_SOURCE: Record<BookingSource, string> = { online: "online", walkIn: "walk_in", phone: "phone" };
const OUTCOME_BY_STATUS: Record<string, Outcome> = { completed: "completed", cancelled: "cancelled", no_show: "noShow" };

const noOutcomes = (): Record<Outcome, number> => ({ completed: 0, cancelled: 0, noShow: 0 });
const sourceOf = (stored: string): BookingSource => (stored === "walk_in" ? "walkIn" : stored === "phone" ? "phone" : "online");

/** the first day of each of the six months ending with the month of `end` */
export function trendMonths(end: string): string[] {
  const [year = 0, month = 1] = end.split("-").map(Number);
  return Array.from({ length: 6 }, (_, index) => new Date(Date.UTC(year, month - 6 + index, 1)).toISOString().slice(0, 10));
}

export async function loadReportSummary(
  supabase: SupabaseClient,
  tenantId: string,
  { start, end, source, mode }: DateRange & { source: SourceFilter; mode: "operational" | "business" }
): Promise<ReportSummary> {
  const months = trendMonths(end);
  const [document, members, commissionsIncluded] = await Promise.all([
    readSummary(supabase, {
      tenantId,
      from: start,
      to: end,
      source: source === "all" ? null : DB_SOURCE[source],
      trendFrom: mode === "business" ? (months[0] ?? null) : null,
    }),
    readStaffMembers(supabase, tenantId),
    hasPlanFeature(tenantId, "reports_commissions"),
  ]);

  const counts = noOutcomes();
  const byStaff = new Map<string, Record<Outcome, number>>();
  for (const row of document.outcomes) {
    const outcome = OUTCOME_BY_STATUS[row.status];
    if (!outcome) continue;
    counts[outcome] += row.count;
    const mine = byStaff.get(row.staff_id) ?? noOutcomes();
    mine[outcome] += row.count;
    byStaff.set(row.staff_id, mine);
  }

  const work = new Map(document.staff.map((row) => [row.staff_id, row]));
  const staff = members
    .filter((member) => member.active || byStaff.has(member.id) || work.has(member.id))
    .map((member) => ({
      id: member.id,
      name: member.full_name,
      rule: commissionsIncluded ? formatStaffCommission(member.commission_type, member.commission_value) : "",
      counts: byStaff.get(member.id) ?? noOutcomes(),
      quantity: work.get(member.id)?.services ?? 0,
      revenue: work.get(member.id)?.revenue ?? 0,
      // left out here, so the figures never reach a browser whose plan does not include them
      commission: commissionsIncluded ? (work.get(member.id)?.commission ?? 0) : 0,
    }));

  const daily = new Map<string, ReportSummary["daily"][number]>();
  const bySource = SOURCES.map(({ id }) => ({ source: id, count: 0, gross: 0 }));
  for (const row of document.daily) {
    const key = sourceOf(row.source);
    const entry = daily.get(row.day) ?? { day: row.day, total: 0, split: { online: 0, walkIn: 0, phone: 0 } };
    entry.total += row.count;
    entry.split[key] += row.count;
    daily.set(row.day, entry);
    const total = bySource.find((item) => item.source === key);
    if (total) {
      total.count += row.count;
      total.gross += row.gross;
    }
  }

  const monthGross = new Map(document.months.map((row) => [row.month, row.gross]));

  return {
    range: { start, end },
    source,
    counts,
    gross: bySource.reduce((sum, item) => sum + item.gross, 0),
    commissions: staff.reduce((sum, member) => sum + member.commission, 0),
    commissionsIncluded,
    daily: [...daily.values()].sort((a, b) => a.day.localeCompare(b.day)),
    bySource,
    staff,
    trend: months.map((first) => ({
      key: first,
      label: new Date(first).toLocaleDateString("en-PH", { month: "short", timeZone: "UTC" }),
      gross: monthGross.get(first.slice(0, 7)) ?? 0,
    })),
  };
}

function ledgerFilter(tenantId: string, query: LedgerQuery): LedgerFilter {
  const range = quarterRange(query.year, query.quarter);
  return {
    tenantId,
    book: query.book,
    from: range.start,
    to: range.end,
    method: query.method === "all" ? null : query.method,
    category: query.category === "all" ? null : query.category,
    term: searchTerm(query.search),
  };
}

const isChannel = (value: string): value is PaymentChannel => value in METHOD_LABELS;

function toRow(row: Awaited<ReturnType<typeof readLedgerRows>>[number]): LedgerRow {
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

export async function loadLedgerPage(supabase: SupabaseClient, tenantId: string, query: LedgerQuery & { page: number }): Promise<LedgerPage> {
  const filter = ledgerFilter(tenantId, query);
  const totals = readLedgerTotals(supabase, filter);
  const quarters = Promise.all(
    QUARTERS.map(async ({ quarter }) => {
      // the consolidation covers the whole book, whatever the list is filtered to
      const row = await readLedgerTotals(supabase, ledgerFilter(tenantId, { ...query, quarter, method: "all", category: "all", search: "" }));
      return { quarter, records: row.records, gross: row.gross_cents, vat: row.vat_cents };
    })
  );
  const result = await readPaged(
    query.page,
    LEDGER_PAGE_SIZE,
    async () => (await totals).records,
    (first, last) => readLedgerRows(supabase, filter, query.sort === "newest", first, last)
  );
  const sum = await totals;
  return {
    ...result,
    book: query.book,
    rows: result.rows.map(toRow),
    totals: { gross: sum.gross_cents, vat: sum.vat_cents },
    quarters: await quarters,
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

export async function loadLedgerSetup(supabase: SupabaseClient, tenantId: string): Promise<LedgerSetup> {
  return { today: manilaDateKey(new Date()), ...(await readLedgerSetup(supabase, tenantId)) };
}
