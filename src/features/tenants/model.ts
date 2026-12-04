// shared by the tenant screens and their server code. no server imports here.
import { toCsv } from "../../lib/csv.ts";
import type { Paged } from "../../lib/paging.ts";
import { manilaDateKey, manilaMidnight } from "../../lib/manila.ts";

export const RENEWAL_WINDOW_DAYS = 7;
export const PAGE_SIZE = 20;
export const DETAIL_PAGE_SIZE = 10;
export const EXPORT_LIMIT = 5000;

export type TenantAccessState = "active" | "suspended";
export type BillingStatus = "trialing" | "active" | "past_due" | "cancelled" | "expired" | "none";
export type TenantStatusFilter = "all" | "active" | "suspended" | "renewing";

export type TenantItem = {
  /** the application id: every admin action takes this */
  id: string;
  tenantId: string;
  name: string;
  reference: string;
  initials: string;
  owner: string;
  email: string;
  access: TenantAccessState;
  planCode: string;
  planName: string;
  /** pesos per month */
  price: number;
  billingStatus: BillingStatus;
  /** end of the trial or of the paid period */
  nextBilling: string | null;
  scheduledPlan: { name: string; at: string } | null;
  approvedAt: string | null;
};

export type PlanOption = { code: string; name: string; price: number };

export type TenantCounts = { all: number; active: number; renewing: number; suspended: number };

export type TenantSort = "newest" | "oldest" | "name" | "billing";
export const sortOptions: { value: TenantSort; label: string }[] = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "name", label: "Name A to Z" },
  { value: "billing", label: "Next billing soonest" },
];
export type TenantFilters = { query: string; status: TenantStatusFilter; plan: string; sort: TenantSort };

export type TenantPage = {
  now: string;
  rows: TenantItem[];
  total: number;
  page: number;
  pages: number;
  /** across all businesses, whatever the filters */
  counts: TenantCounts;
  plans: PlanOption[];
};

export type TenantSummary = {
  counts: TenantCounts;
  nextRenewal: { id: string; name: string; at: string } | null;
};

export type TenantInvoice = { id: string; number: string; plan: string; issuedAt: string; dueAt: string; total: number; paid: number; status: string };

export type TenantEvent = { id: string; at: string; actor: string; action: string; before: string; after: string; reason: string };

export type TenantDetail = TenantItem & {
  phone: string;
  businessType: string;
  address: string;
  slug: string;
  websitePublished: boolean;
  cancelAtPeriodEnd: boolean;
  reactivationRequestedAt: string | null;
  usage: { label: string; used: number; limit: number | null }[];
  invoices: Paged<TenantInvoice>;
  paymentsToReview: number;
  history: Paged<TenantEvent>;
};

export const billingLabels: Record<BillingStatus, string> = {
  trialing: "Free trial",
  active: "Paid",
  past_due: "Past due",
  cancelled: "Cancelled",
  expired: "Expired",
  none: "No subscription",
};

export function formatMoney(pesos: number): string {
  return `₱${pesos.toLocaleString("en-PH", { minimumFractionDigits: pesos % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
}

export function formatDay(value: string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-PH", { timeZone: "Asia/Manila", month: "short", day: "numeric", year: "numeric" });
}

/** calendar days in manila from `now` until `value` */
export function daysUntil(value: string, now: string): number {
  const dayNumber = (date: string) => Date.parse(`${manilaDateKey(date)}T00:00:00Z`) / 86_400_000;
  return dayNumber(value) - dayNumber(now);
}

export function isRenewingSoon(tenant: Pick<TenantItem, "access" | "nextBilling" | "billingStatus">, now: string): boolean {
  if (tenant.access !== "active" || !tenant.nextBilling) return false;
  if (tenant.billingStatus === "cancelled" || tenant.billingStatus === "expired") return false;
  const days = daysUntil(tenant.nextBilling, now);
  return days >= 0 && days <= RENEWAL_WINDOW_DAYS;
}

/** the same window as isRenewingSoon, as instants the database can compare */
export function renewalWindow(now: string): { from: string; before: string } {
  return { from: manilaMidnight(now), before: manilaMidnight(now, -(RENEWAL_WINDOW_DAYS + 1)) };
}

export function tenantsCsv(tenants: readonly TenantItem[]): string {
  return toCsv(
    ["Business", "Account ID", "Owner", "Email", "Plan", "Monthly price (PHP)", "Billing", "Next billing", "Access"],
    tenants.map((tenant) => [
      tenant.name,
      tenant.reference,
      tenant.owner,
      tenant.email,
      tenant.planName,
      tenant.price,
      billingLabels[tenant.billingStatus],
      formatDay(tenant.nextBilling),
      tenant.access,
    ])
  );
}
