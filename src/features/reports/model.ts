// shared by the report screens and their server code. no server imports here.

export const SOURCE_LABELS = {
  online: "Online Web/PWA",
  walkIn: "In-Person Walk-In",
  phone: "Phone/Message",
} as const;

export type BookingSource = keyof typeof SOURCE_LABELS;

export const SOURCES = [
  { id: "online", short: "Online", split: "Online Web/PWA", color: "bg-burnt", token: "var(--color-burnt)" },
  { id: "walkIn", short: "Walk-in", split: "Walk-in", color: "bg-sky-deep", token: "var(--color-sky-deep)" },
  { id: "phone", short: "Phone", split: "Phone/Message", color: "bg-body", token: "var(--color-body)" },
] as const;

export type Outcome = "completed" | "cancelled" | "noShow";
export type SourceFilter = "all" | BookingSource;
export type DateRange = { start: string; end: string };

export type SourceTotal = { source: BookingSource; count: number; gross: number };
export type DayActivity = { day: string; total: number; split: Record<BookingSource, number> };

export type StaffReport = {
  id: string;
  name: string;
  rule: string;
  counts: Record<Outcome, number>;
  /** service lines completed */
  quantity: number;
  revenue: number;
  commission: number;
};

export type ReportSummary = {
  range: DateRange;
  source: SourceFilter;
  /** null for every branch the viewer can see */
  branchId: string | null;
  counts: Record<Outcome, number>;
  /** completed appointments, in cents */
  gross: number;
  commissions: number;
  /** false when the plan does not include commission figures, which are then zero */
  commissionsIncluded: boolean;
  daily: DayActivity[];
  bySource: SourceTotal[];
  staff: StaffReport[];
  trend: { key: string; label: string; gross: number }[];
};

export const BOOKS = [
  { value: "sales", label: "Sales Journal" },
  { value: "cash", label: "Cash Receipts Book" },
] as const;

export type BookType = (typeof BOOKS)[number]["value"];
export type TaxClass = "nonVat" | "vat";

export const BIR_DISCLAIMER =
  "Notice: Fides is an operational management and record consolidation tool. Generated books and quarterly tax summaries are provided for internal reference and filing preparation only. Fides does not transmit electronic returns directly to the Bureau of Internal Revenue.";

export function taxClassFromDb(stored: string | null | undefined): TaxClass {
  return stored === "vat" ? "vat" : "nonVat";
}

export function taxClassToDb(value: TaxClass): "vat" | "non_vat" {
  return value === "vat" ? "vat" : "non_vat";
}

/** escapes literal underscores so PostgREST ILIKE matches the SQL ESCAPE clause */
export function escapeLikeLiteral(term: string): string {
  return term.replaceAll("_", "\\_");
}

/** the first day of each of the six months ending with the month of `end` */
export function trendMonths(end: string): string[] {
  const [year = 0, month = 1] = end.split("-").map(Number);
  return Array.from({ length: 6 }, (_, index) => new Date(Date.UTC(year, month - 6 + index, 1)).toISOString().slice(0, 10));
}

export type SummaryDocument = {
  daily: { day: string; source: string; count: number; gross: number }[];
  outcomes: { staff_id: string | null; status: string; count: number }[];
  staff: { staff_id: string; services: number; revenue: number; commission: number }[];
  months: { month: string; gross: number }[];
};

export type StaffMemberSummaryInput = {
  id: string;
  fullName: string;
  commissionRule: string;
  active: boolean;
};

const OUTCOME_BY_STATUS: Record<string, Outcome> = {
  completed: "completed",
  cancelled: "cancelled",
  no_show: "noShow",
};

const noOutcomes = (): Record<Outcome, number> => ({ completed: 0, cancelled: 0, noShow: 0 });
const sourceOf = (stored: string): BookingSource => (stored === "walk_in" ? "walkIn" : stored === "phone" ? "phone" : "online");

export function buildReportSummary(args: {
  range: DateRange;
  source: SourceFilter;
  months: readonly string[];
  document: SummaryDocument;
  members: readonly StaffMemberSummaryInput[];
  commissionsIncluded: boolean;
  branchId?: string | null;
}): ReportSummary {
  const { range, source, months, document, members, commissionsIncluded } = args;
  const counts = noOutcomes();
  const byStaff = new Map<string, Record<Outcome, number>>();

  for (const row of document.outcomes) {
    const outcome = OUTCOME_BY_STATUS[row.status];
    if (!outcome) continue;
    counts[outcome] += row.count;
    if (!row.staff_id) continue;
    const mine = byStaff.get(row.staff_id) ?? noOutcomes();
    mine[outcome] += row.count;
    byStaff.set(row.staff_id, mine);
  }

  const work = new Map(document.staff.map((row) => [row.staff_id, row]));
  const staff: StaffReport[] = members
    .filter((member) => member.active || byStaff.has(member.id) || work.has(member.id))
    .map((member) => ({
      id: member.id,
      name: member.fullName,
      rule: commissionsIncluded ? member.commissionRule : "",
      counts: byStaff.get(member.id) ?? noOutcomes(),
      quantity: work.get(member.id)?.services ?? 0,
      revenue: work.get(member.id)?.revenue ?? 0,
      // left out here, so the figures never reach a browser whose plan does not include them
      commission: commissionsIncluded ? (work.get(member.id)?.commission ?? 0) : 0,
    }));

  const daily = new Map<string, DayActivity>();
  const bySource: SourceTotal[] = SOURCES.map(({ id }) => ({ source: id, count: 0, gross: 0 }));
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
    range,
    source,
    branchId: args.branchId ?? null,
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

export const METHOD_LABELS = {
  cash: "Cash",
  ewallet: "E-wallet (GCash / Maya)",
  card: "Card",
  bank_transfer: "Bank transfer",
  other: "Other",
  split: "More than one",
  unpaid: "Unpaid",
} as const;

export type PaymentChannel = keyof typeof METHOD_LABELS;

export const LEDGER_PAGE_SIZE = 10;
export const LEDGER_EXPORT_LIMIT = 5000;

export type Quarter = 1 | 2 | 3 | 4;
export const QUARTERS: readonly { quarter: Quarter; label: string; months: string; start: string; end: string }[] = [
  { quarter: 1, label: "Q1", months: "Jan – Mar", start: "01-01", end: "03-31" },
  { quarter: 2, label: "Q2", months: "Apr – Jun", start: "04-01", end: "06-30" },
  { quarter: 3, label: "Q3", months: "Jul – Sep", start: "07-01", end: "09-30" },
  { quarter: 4, label: "Q4", months: "Oct – Dec", start: "10-01", end: "12-31" },
];

export function quarterRange(year: number, quarter: Quarter): DateRange {
  const found = QUARTERS.find((item) => item.quarter === quarter);
  return { start: `${year}-${found?.start ?? "01-01"}`, end: `${year}-${found?.end ?? "12-31"}` };
}

/** whether a quarter is over, running or still to come, seen from `today` (a manila date) */
export function quarterState(year: number, quarter: Quarter, today: string): "closed" | "current" | "upcoming" {
  const { start, end } = quarterRange(year, quarter);
  if (today > end) return "closed";
  return today < start ? "upcoming" : "current";
}

export type LedgerRow = {
  id: string;
  day: string;
  time: string;
  customer: string;
  reference: string;
  service: string;
  quantity: number;
  method: string;
  category: string;
  staff: string;
  grossCents: number;
  vatCents: number;
};

/** a branch the viewer may filter reports by. closed branches stay listed for their past figures */
export type ReportBranch = { id: string; name: string; active: boolean };

export type LedgerQuery = {
  /** null consolidates every branch the viewer can see */
  branchId: string | null;
  book: BookType;
  year: number;
  quarter: Quarter;
  method: PaymentChannel | "all";
  category: string;
  search: string;
  sort: "newest" | "oldest";
};

export type LedgerPage = {
  book: BookType;
  rows: LedgerRow[];
  total: number;
  page: number;
  pages: number;
  /** across every matching entry, not only this page */
  totals: { gross: number; vat: number };
  quarters: { quarter: Quarter; records: number; gross: number; vat: number }[];
  /** the consolidation by branch for the quarter's whole book. empty for a single branch or when one is chosen */
  branches: { branchId: string | null; name: string; records: number; gross: number; vat: number }[];
};

export type LedgerSetup = {
  today: string;
  vatRate: number;
  taxClassification: TaxClass;
  canSaveTaxClass: boolean;
  categories: string[];
};
