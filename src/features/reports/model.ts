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

export type LedgerQuery = {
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
};

export type LedgerSetup = {
  today: string;
  vatRate: number;
  categories: string[];
};
