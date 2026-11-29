import "server-only";
import type { AdminActor } from "@/lib/admin/identity";
import { initialsOf } from "@/lib/applications/documents";
import { ServiceError } from "@/lib/applications/errors";
import { listTiers, type PlanTier } from "@/lib/applications/tiers";
import { logError } from "@/lib/log";
import { sendBillingReminderEmail } from "@/lib/mail/emails";
import { createAdminClient, type AdminClient } from "@/lib/supabase/admin";
import type { AccountApplicationRow } from "@/types/database.types";
import { readPaged, type Paged } from "@/lib/paging";
import { searchTerm } from "@/lib/search";
import {
  DETAIL_PAGE_SIZE,
  EXPORT_LIMIT,
  PAGE_SIZE,
  formatDay,
  isRenewingSoon,
  renewalWindow,
  type PlanOption,
  type TenantCounts,
  type TenantDetail,
  type TenantEvent,
  type TenantInvoice,
  type TenantFilters,
  type TenantItem,
  type TenantPage,
  type TenantSummary,
} from "./model";
import {
  countHistory,
  countInvoices,
  countTenants,
  readHistory,
  readInvoices,
  readAppointmentLimit,
  readNamesAndSubscriptions,
  readNextRenewal,
  readTenantActivity,
  readTenantApplication,
  readTenantApplications,
  readTenantIds,
  type ListFilter,
} from "./queries";

type Result = { message: string; warning?: string };
type Related = Awaited<ReturnType<typeof readNamesAndSubscriptions>>;

const CURRENT = new Set(["trialing", "active", "past_due"]);

function toItems(applications: AccountApplicationRow[], related: Related, tiers: PlanTier[]): TenantItem[] {
  const businesses = new Map(related.businesses.map((row) => [row.application_id, row]));
  const owners = new Map(related.identities.map((row) => [row.application_id, row.owner_legal_name]));
  const subscriptions = Map.groupBy(related.subscriptions, (row) => row.tenant_id);
  const tierById = new Map(tiers.map((tier) => [tier.id, tier]));

  return applications.flatMap((app) => {
    if (!app.tenant_id) return [];
    // newest first: the running subscription if there is one, else the last one it had
    const history = subscriptions.get(app.tenant_id) ?? [];
    const subscription = history.find((row) => CURRENT.has(row.status)) ?? history[0];
    const tier = (subscription ? tierById.get(subscription.tier_id) : undefined) ?? tiers.find((item) => item.code === app.plan_code);
    const scheduled = subscription?.admin_scheduled_tier_id ? tierById.get(subscription.admin_scheduled_tier_id) : undefined;
    const name = businesses.get(app.id)?.business_name ?? app.full_name;
    return [
      {
        id: app.id,
        tenantId: app.tenant_id,
        name,
        reference: app.reference_code,
        initials: initialsOf(name),
        owner: owners.get(app.id) ?? app.full_name,
        email: app.email,
        access: app.status === "suspended" ? ("suspended" as const) : ("active" as const),
        planCode: tier?.code ?? app.plan_code,
        planName: tier?.name ?? app.plan_code,
        price: tier?.price ?? 0,
        billingStatus: subscription?.status ?? ("none" as const),
        nextBilling: (subscription?.status === "trialing" ? subscription.trial_ends_at : subscription?.current_period_end) ?? null,
        scheduledPlan: scheduled && subscription?.admin_scheduled_at ? { name: scheduled.name, at: subscription.admin_scheduled_at } : null,
        approvedAt: app.approved_at,
      },
    ];
  });
}

function planOptions(tiers: PlanTier[]): PlanOption[] {
  return tiers.filter((tier) => tier.active).map(({ code, name, price }) => ({ code, name, price }));
}

function listFilter(filters: TenantFilters, now: string): ListFilter {
  return { term: searchTerm(filters.query), status: filters.status, plan: filters.plan, renewal: renewalWindow(now) };
}

const EVERYTHING: TenantFilters = { query: "", status: "all", plan: "all" };

async function countByStatus(admin: AdminClient, now: string): Promise<TenantCounts> {
  const count = (status: TenantFilters["status"]) => countTenants(admin, listFilter({ ...EVERYTHING, status }, now));
  const [all, active, renewing, suspended] = await Promise.all([count("all"), count("active"), count("renewing"), count("suspended")]);
  return { all, active, renewing, suspended };
}

/** full items for the given applications, in the same order */
async function itemsFor(admin: AdminClient, applicationIds: string[], tiers: PlanTier[]): Promise<TenantItem[]> {
  const applications = await readTenantApplications(admin, applicationIds);
  const related = await readNamesAndSubscriptions(
    admin,
    applications.map((app) => app.id),
    applications.flatMap((app) => (app.tenant_id ? [app.tenant_id] : []))
  );
  const byId = new Map(toItems(applications, related, tiers).map((item) => [item.id, item]));
  return applicationIds.flatMap((id) => byId.get(id) ?? []);
}

/** callers must have checked the admin first, as for every read here */
export async function loadTenantPage({ page, ...filters }: TenantFilters & { page: number }): Promise<TenantPage> {
  const admin = createAdminClient();
  const now = new Date().toISOString();
  const filter = listFilter(filters, now);
  const [result, counts, tiers] = await Promise.all([
    readPaged(
      page,
      PAGE_SIZE,
      () => countTenants(admin, filter),
      (first, last) => readTenantIds(admin, filter, first, last)
    ),
    countByStatus(admin, now),
    listTiers(admin),
  ]);
  const rows = await itemsFor(admin, result.rows, tiers);
  return { now, rows, total: result.total, page: result.page, pages: result.pages, counts, plans: planOptions(tiers) };
}

export async function loadTenantExport(filters: TenantFilters): Promise<{ tenants: TenantItem[]; total: number }> {
  const admin = createAdminClient();
  const filter = listFilter(filters, new Date().toISOString());
  const [total, tiers] = await Promise.all([countTenants(admin, filter), listTiers(admin)]);
  const ids: string[] = [];
  // the api returns at most 1000 rows per request
  for (let first = 0; first < Math.min(total, EXPORT_LIMIT); first += 1000) {
    ids.push(...(await readTenantIds(admin, filter, first, Math.min(first + 1000, total, EXPORT_LIMIT) - 1)));
  }
  return { tenants: await itemsFor(admin, ids, tiers), total };
}

export async function loadTenantSummary(): Promise<TenantSummary> {
  const admin = createAdminClient();
  const now = new Date().toISOString();
  const [counts, next] = await Promise.all([countByStatus(admin, now), readNextRenewal(admin, listFilter(EVERYTHING, now))]);
  const nextRenewal =
    next?.application_id && next.next_billing
      ? { id: next.application_id, name: next.business_name ?? "A business", at: next.next_billing }
      : null;
  return { counts, nextRenewal };
}

/** the month in manila (utc+8) that contains `now` */
function manilaMonth(now: Date): { start: string; end: string } {
  const local = new Date(now.getTime() + 8 * 3_600_000);
  const boundary = (offset: number) => new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + offset, 1) - 8 * 3_600_000).toISOString();
  return { start: boundary(0), end: boundary(1) };
}

async function loadOne(admin: AdminClient, applicationId: string) {
  const [app, tiers] = await Promise.all([readTenantApplication(admin, applicationId), listTiers(admin)]);
  if (!app?.tenant_id) return null;
  const related = await readNamesAndSubscriptions(admin, [app.id], [app.tenant_id]);
  const [item] = toItems([app], related, tiers);
  return item ? { app, item, related, tiers } : null;
}

async function invoicePage(admin: AdminClient, tenantId: string, page: number): Promise<Paged<TenantInvoice>> {
  const result = await readPaged(
    page,
    DETAIL_PAGE_SIZE,
    () => countInvoices(admin, tenantId),
    (first, last) => readInvoices(admin, tenantId, first, last)
  );
  return {
    ...result,
    rows: result.rows.map((row) => ({
      id: row.id,
      number: row.invoice_number,
      plan: row.tier_name,
      issuedAt: row.issued_at,
      dueAt: row.due_at,
      total: row.total_cents / 100,
      paid: row.amount_paid_cents / 100,
      status: row.status,
    })),
  };
}

async function historyPage(admin: AdminClient, applicationId: string, page: number): Promise<Paged<TenantEvent>> {
  const result = await readPaged(
    page,
    DETAIL_PAGE_SIZE,
    () => countHistory(admin, applicationId),
    (first, last) => readHistory(admin, applicationId, first, last)
  );
  return {
    ...result,
    rows: result.rows.map((row) => ({
      id: row.id,
      at: row.created_at,
      actor: row.actor,
      action: row.action,
      before: row.before_value,
      after: row.after_value,
      reason: row.reason,
    })),
  };
}

export async function loadTenantInvoices(applicationId: string, page: number): Promise<Paged<TenantInvoice>> {
  const admin = createAdminClient();
  const app = await readTenantApplication(admin, applicationId);
  if (!app?.tenant_id) throw new ServiceError("This business no longer exists.", 404);
  return invoicePage(admin, app.tenant_id, page);
}

export async function loadTenantHistory(applicationId: string, page: number): Promise<Paged<TenantEvent>> {
  return historyPage(createAdminClient(), applicationId, page);
}

export async function loadTenant(applicationId: string): Promise<{ now: string; plans: PlanOption[]; tenant: TenantDetail } | null> {
  const admin = createAdminClient();
  const found = await loadOne(admin, applicationId);
  if (!found) return null;
  const { app, item, related, tiers } = found;
  const now = new Date();
  const month = manilaMonth(now);
  const tier = tiers.find((entry) => entry.code === item.planCode);
  const [activity, appointmentLimit, invoices, history] = await Promise.all([
    readTenantActivity(admin, item.tenantId, month.start, month.end),
    tier ? readAppointmentLimit(admin, tier.id) : Promise.resolve(null),
    invoicePage(admin, item.tenantId, 1),
    historyPage(admin, app.id, 1),
  ]);
  const business = related.businesses[0];
  const subscription = related.subscriptions.find((row) => CURRENT.has(row.status)) ?? related.subscriptions[0];

  return {
    now: now.toISOString(),
    plans: planOptions(tiers),
    tenant: {
      ...item,
      phone: app.phone ?? "—",
      businessType: business?.business_type ?? "Service business",
      address: business ? `${business.street_address}, ${business.city}, ${business.province} ${business.zip_code}` : "—",
      slug: activity.slug,
      websitePublished: activity.published,
      cancelAtPeriodEnd: subscription?.cancel_at_period_end ?? false,
      reactivationRequestedAt: subscription?.reactivation_requested_at ?? null,
      usage: [
        { label: "Active staff", used: activity.staff, limit: tier?.staffLimit ?? null },
        { label: "Appointments this month", used: activity.appointments, limit: appointmentLimit },
        { label: "Customers", used: activity.customers, limit: null },
      ],
      invoices,
      paymentsToReview: activity.paymentsToReview,
      history,
    },
  };
}

const PLAN_ERRORS: Record<string, [message: string, status: number]> = {
  APPLICATION_NOT_FOUND: ["This business no longer exists.", 404],
  NOT_A_TENANT: ["Only approved businesses have a plan to change.", 409],
  PLAN_UNAVAILABLE: ["The selected plan is not available.", 400],
  PLAN_UNCHANGED: ["The business is already on this plan.", 409],
};

export async function changeTenantPlan(applicationId: string, planCode: string, reason: string, actor: AdminActor): Promise<Result> {
  const admin = createAdminClient();
  const { data: outcome, error } = await admin.rpc("change_tenant_plan", {
    p_application_id: applicationId,
    p_tier_code: planCode,
    p_actor_id: actor.id,
    p_actor_name: actor.displayName,
    p_reason: reason,
  });
  if (error) {
    const known = PLAN_ERRORS[error.message];
    if (known) throw new ServiceError(known[0], known[1]);
    logError("tenants.plan", error);
    throw new ServiceError("Could not change the plan.", 500);
  }

  const found = await loadOne(admin, applicationId);
  const name = found?.item.name ?? "The business";
  if (outcome === "scheduled" && found?.item.scheduledPlan) {
    return { message: `${name} moves to ${found.item.scheduledPlan.name} on ${formatDay(found.item.scheduledPlan.at)}.` };
  }
  if (outcome === "cancelled") return { message: `The scheduled change was cancelled. ${name} stays on ${found?.item.planName ?? "its plan"}.` };
  return { message: `${name} is now on ${found?.item.planName ?? "the new plan"}.` };
}

export async function sendRenewalReminders(applicationIds: string[]): Promise<Result> {
  const admin = createAdminClient();
  const now = new Date().toISOString();
  const chosen = await itemsFor(admin, applicationIds, await listTiers(admin));
  const due = chosen.filter((tenant) => isRenewingSoon(tenant, now));
  let sent = 0;
  for (const tenant of due) {
    try {
      await sendBillingReminderEmail({
        to: tenant.email,
        ownerName: tenant.owner,
        businessName: tenant.name,
        planName: tenant.planName,
        planPrice: tenant.price,
        billingDate: formatDay(tenant.nextBilling),
      });
      sent += 1;
    } catch (error) {
      logError("tenants.reminder", error);
    }
  }
  if (due.length && !sent) throw new ServiceError("The reminders could not be sent. Please try again.", 502);

  const skipped = applicationIds.length - due.length;
  const failed = due.length - sent;
  return {
    message: `Billing reminders were sent to ${sent} ${sent === 1 ? "business" : "businesses"}.`,
    warning:
      [skipped ? `${skipped} skipped: no renewal within 7 days.` : "", failed ? `${failed} could not be sent.` : ""].filter(Boolean).join(" ") ||
      undefined,
  };
}
