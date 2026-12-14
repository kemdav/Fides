import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { matchAny } from "@/lib/search";
import { escapeLikeLiteral, taxClassFromDb, type SummaryDocument, type TaxClass } from "./model";

// the signed-in user's client, so row level security applies. the generated types lack these
// functions and the view, so everything read here is parsed

const number = z.coerce.number();

const summaryDocument = z.object({
  daily: z.array(z.object({ day: z.string(), source: z.string(), count: number, gross: number })),
  outcomes: z.array(z.object({ staff_id: z.string().nullable(), status: z.string(), count: number })),
  staff: z.array(z.object({ staff_id: z.string(), services: number, revenue: number, commission: number })),
  months: z.array(z.object({ month: z.string(), gross: number })),
});

const ledgerRow = z.object({
  id: z.string(),
  occurred_at: z.string(),
  day: z.string(),
  customer: z.string(),
  reference: z.string(),
  service: z.string(),
  quantity: number,
  method: z.string(),
  category: z.string(),
  staff_name: z.string().nullable(),
  gross_cents: number,
  vat_cents: number,
});

const totalsRow = z.object({ records: number, gross_cents: number, vat_cents: number });
const quarterTotalsRow = z.object({ quarter: number, records: number, gross_cents: number, vat_cents: number });

export type LedgerFilter = {
  tenantId: string;
  branchId: string | null;
  book: string;
  from: string;
  to: string;
  method: string | null;
  category: string | null;
  term: string;
};

function failed(what: string, error: { message: string }): Error {
  return new Error(`could not load ${what}: ${error.message}`);
}

export type LedgerRowRecord = z.output<typeof ledgerRow>;
export type LedgerTotalsRecord = z.output<typeof totalsRow>;
export type StaffMemberRecord = {
  id: string;
  full_name: string;
  commission_type: string;
  commission_value: number;
  active: boolean;
};

export async function readSummary(
  supabase: SupabaseClient,
  args: { tenantId: string; branchId: string | null; from: string; to: string; source: string | null; trendFrom: string | null }
): Promise<SummaryDocument> {
  const { data, error } = await supabase.rpc("report_summary", {
    p_tenant_id: args.tenantId,
    p_from: args.from,
    p_to: args.to,
    p_source: args.source,
    p_trend_from: args.trendFrom,
    p_branch_id: args.branchId,
  });
  if (error) throw failed("the report", error);
  return summaryDocument.parse(data);
}

export async function readStaffMembers(supabase: SupabaseClient, tenantId: string): Promise<StaffMemberRecord[]> {
  const { data, error } = await supabase
    .from("staff_members")
    .select("id, full_name, commission_type, commission_value, active")
    .eq("tenant_id", tenantId)
    .order("full_name");
  if (error) throw failed("staff", error);
  return z
    .array(z.object({ id: z.string(), full_name: z.string(), commission_type: z.string(), commission_value: number, active: z.boolean() }))
    .parse(data);
}

function nextIsoDate(isoDate: string): string {
  const [year = "1970", month = "01", day = "01"] = isoDate.split("-");
  return new Date(Date.UTC(Number(year), Number(month) - 1, Number(day) + 1)).toISOString().slice(0, 10);
}

function ledgerQuery(supabase: SupabaseClient, filter: LedgerFilter) {
  // push timestamptz bounds alongside manila date bounds so postgres can scan payment/appointment indexes
  let query = supabase
    .from("report_ledger")
    .select("*")
    .eq("tenant_id", filter.tenantId)
    .eq("book", filter.book)
    .gte("occurred_at", `${filter.from}T00:00:00+08:00`)
    .lt("occurred_at", `${nextIsoDate(filter.to)}T00:00:00+08:00`)
    .gte("day", filter.from)
    .lte("day", filter.to);
  if (filter.branchId) query = query.eq("branch_id", filter.branchId);
  if (filter.method) query = query.eq("method", filter.method);
  if (filter.category) query = query.eq("category", filter.category);
  if (filter.term) query = query.or(matchAny(["customer", "reference"], escapeLikeLiteral(filter.term)));
  return query;
}

export async function readLedgerRows(
  supabase: SupabaseClient,
  filter: LedgerFilter,
  newestFirst: boolean,
  first: number,
  last: number
): Promise<LedgerRowRecord[]> {
  const { data, error } = await ledgerQuery(supabase, filter)
    .order("occurred_at", { ascending: !newestFirst })
    .order("id")
    .range(first, last);
  if (error) throw failed("the ledger", error);
  return z.array(ledgerRow).parse(data);
}

export async function readLedgerTotals(supabase: SupabaseClient, filter: LedgerFilter): Promise<LedgerTotalsRecord> {
  const { data, error } = await supabase.rpc("report_ledger_totals", {
    p_tenant_id: filter.tenantId,
    p_book: filter.book,
    p_from: filter.from,
    p_to: filter.to,
    p_method: filter.method,
    p_category: filter.category,
    p_search: filter.term || null,
    p_branch_id: filter.branchId,
  });
  if (error) throw failed("the ledger totals", error);
  const [row] = z.array(totalsRow).parse(data);
  return row ?? { records: 0, gross_cents: 0, vat_cents: 0 };
}

export async function readLedgerQuarterTotals(
  supabase: SupabaseClient,
  args: { tenantId: string; book: string; year: number; branchId: string | null }
): Promise<z.output<typeof quarterTotalsRow>[]> {
  const { data, error } = await supabase.rpc("report_ledger_quarter_totals", {
    p_tenant_id: args.tenantId,
    p_book: args.book,
    p_year: args.year,
    p_branch_id: args.branchId,
  });
  if (error) throw failed("the quarter totals", error);
  return z.array(quarterTotalsRow).parse(data);
}

const branchTotalsRow = z.object({ branch_id: z.string().nullable(), records: number, gross_cents: number, vat_cents: number });

export async function readLedgerBranchTotals(
  supabase: SupabaseClient,
  args: { tenantId: string; book: string; from: string; to: string }
): Promise<z.output<typeof branchTotalsRow>[]> {
  const { data, error } = await supabase.rpc("report_ledger_branch_totals", {
    p_tenant_id: args.tenantId,
    p_book: args.book,
    p_from: args.from,
    p_to: args.to,
  });
  if (error) throw failed("the branch totals", error);
  return z.array(branchTotalsRow).parse(data);
}

export async function readLedgerSetup(
  supabase: SupabaseClient,
  tenantId: string
): Promise<{ vatRate: number; taxClassification: TaxClass; categories: string[] }> {
  const [settings, categories] = await Promise.all([
    supabase.from("tenant_settings").select("vat_rate_percent, tax_classification").eq("tenant_id", tenantId).maybeSingle(),
    supabase.from("service_categories").select("name").eq("tenant_id", tenantId).order("name"),
  ]);
  if (settings.error) throw failed("the tax rate", settings.error);
  if (categories.error) throw failed("service categories", categories.error);
  const row = z
    .object({ vat_rate_percent: number.nullable(), tax_classification: z.string().nullable().optional() })
    .nullable()
    .parse(settings.data);
  return {
    vatRate: row?.vat_rate_percent ?? 12,
    taxClassification: taxClassFromDb(row?.tax_classification),
    categories: z.array(z.object({ name: z.string() })).parse(categories.data).map((item) => item.name),
  };
}

export async function writeTaxClassification(
  supabase: SupabaseClient,
  tenantId: string,
  taxClassification: "vat" | "non_vat"
): Promise<void> {
  const { error } = await supabase
    .from("tenant_settings")
    .upsert({ tenant_id: tenantId, tax_classification: taxClassification }, { onConflict: "tenant_id" });
  if (error) throw failed("the tax classification", error);
}
