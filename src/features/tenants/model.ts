// shared by the tenant screens and their server code. no server imports here.

export const RENEWAL_WINDOW_DAYS = 7;
export const PAGE_SIZE = 20;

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

export type TenantList = {
  now: string;
  tenants: TenantItem[];
  plans: { code: string; name: string; price: number }[];
};

export type TenantDetail = TenantItem & {
  phone: string;
  businessType: string;
  address: string;
  slug: string;
  websitePublished: boolean;
  cancelAtPeriodEnd: boolean;
  reactivationRequestedAt: string | null;
  usage: { label: string; used: number; limit: number | null }[];
  invoices: { id: string; number: string; plan: string; issuedAt: string; dueAt: string; total: number; paid: number; status: string }[];
  paymentsToReview: number;
  history: { id: string; at: string; actor: string; action: string; before: string; after: string; reason: string }[];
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

const manilaDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" });

/** calendar days in manila from `now` until `value` */
export function daysUntil(value: string, now: string): number {
  const dayNumber = (date: string) => Date.parse(`${manilaDay.format(new Date(date))}T00:00:00Z`) / 86_400_000;
  return dayNumber(value) - dayNumber(now);
}

export function isRenewingSoon(tenant: Pick<TenantItem, "access" | "nextBilling" | "billingStatus">, now: string): boolean {
  if (tenant.access !== "active" || !tenant.nextBilling) return false;
  if (tenant.billingStatus === "cancelled" || tenant.billingStatus === "expired") return false;
  const days = daysUntil(tenant.nextBilling, now);
  return days >= 0 && days <= RENEWAL_WINDOW_DAYS;
}

export function filterTenants<T extends TenantItem>(
  tenants: readonly T[],
  filter: { query: string; status: TenantStatusFilter; plan: string },
  now: string
): T[] {
  const needle = filter.query.trim().toLowerCase();
  return tenants.filter((tenant) => {
    if (filter.status === "renewing" && !isRenewingSoon(tenant, now)) return false;
    if ((filter.status === "active" || filter.status === "suspended") && tenant.access !== filter.status) return false;
    if (filter.plan !== "all" && tenant.planCode !== filter.plan) return false;
    return !needle || [tenant.name, tenant.reference, tenant.owner, tenant.email].some((value) => value.toLowerCase().includes(needle));
  });
}

export function paginate<T>(rows: readonly T[], page: number, size = PAGE_SIZE): { rows: T[]; page: number; pages: number } {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(Math.max(1, Math.trunc(page) || 1), pages);
  return { rows: rows.slice((current - 1) * size, current * size), page: current, pages };
}

/** spreadsheet apps run cells starting with these as formulas, and names come from applicants */
function csvCell(value: string | number): string {
  const text = String(value);
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function tenantsCsv(tenants: readonly TenantItem[]): string {
  const header = ["Business", "Account ID", "Owner", "Email", "Plan", "Monthly price (PHP)", "Billing", "Next billing", "Access"];
  const rows = tenants.map((tenant) =>
    [
      tenant.name,
      tenant.reference,
      tenant.owner,
      tenant.email,
      tenant.planName,
      tenant.price,
      billingLabels[tenant.billingStatus],
      formatDay(tenant.nextBilling),
      tenant.access,
    ]
      .map(csvCell)
      .join(",")
  );
  return [header.map(csvCell).join(","), ...rows].join("\n");
}
