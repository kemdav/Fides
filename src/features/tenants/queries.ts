import "server-only";
import type { AdminClient } from "@/lib/supabase/admin";
import { matchAny } from "@/lib/search";
import type { TenantSort, TenantStatusFilter } from "./model";

// ids travel in the url, so they are sent in batches
const BATCH = 100;

type Result<T> = { data: T[] | null; error: { message: string } | null };

function rows<T>(result: Result<T>, what: string): T[] {
  if (result.error) throw new Error(`could not load ${what}: ${result.error.message}`);
  return result.data ?? [];
}

async function inBatches<T>(values: string[], load: (batch: string[]) => PromiseLike<Result<T>>, what: string): Promise<T[]> {
  const batches: string[][] = [];
  for (let start = 0; start < values.length; start += BATCH) batches.push(values.slice(start, start + BATCH));
  const results = await Promise.all(batches.map(load));
  return results.flatMap((result) => rows(result, what));
}

export type ListFilter = { term: string; status: TenantStatusFilter; plan: string; sort: TenantSort; renewal: { from: string; before: string } };

function listQuery(admin: AdminClient, { term, status, plan, renewal }: ListFilter, head: boolean) {
  let query = admin.from("admin_tenant_list").select("application_id, business_name, next_billing", { count: "exact", head });
  if (status === "active") query = query.eq("status", "approved");
  if (status === "suspended") query = query.eq("status", "suspended");
  if (status === "renewing") {
    query = query
      .eq("status", "approved")
      .not("billing_status", "in", "(cancelled,expired)")
      .gte("next_billing", renewal.from)
      .lt("next_billing", renewal.before);
  }
  if (plan !== "all") query = query.eq("plan_code", plan);
  if (term) query = query.or(matchAny(["business_name", "reference_code", "owner_name", "email"], term));
  return query;
}

export async function countTenants(admin: AdminClient, filter: ListFilter): Promise<number> {
  const { error, count } = await listQuery(admin, filter, true);
  if (error) throw new Error(`could not count tenants: ${error.message}`);
  return count ?? 0;
}

/** application ids, newest approval first */
export async function readTenantIds(admin: AdminClient, filter: ListFilter, first: number, last: number): Promise<string[]> {
  const ordered = listQuery(admin, filter, false);
  const sorted =
    filter.sort === "oldest"
      ? ordered.order("approved_at", { ascending: true })
      : filter.sort === "name"
        ? ordered.order("business_name", { ascending: true })
        : filter.sort === "billing"
          ? ordered.order("next_billing", { ascending: true, nullsFirst: false })
          : ordered.order("approved_at", { ascending: false });
  const query = sorted.order("application_id").range(first, last);
  return rows(await query, "tenants").flatMap((row) => (row.application_id ? [row.application_id] : []));
}

export async function readNextRenewal(admin: AdminClient, filter: ListFilter) {
  const query = listQuery(admin, { ...filter, status: "renewing" }, false).order("next_billing").limit(1);
  return rows(await query, "the next renewal")[0] ?? null;
}

export function readTenantApplications(admin: AdminClient, applicationIds: string[]) {
  return inBatches(
    applicationIds,
    (ids) => admin.from("account_applications").select("*").in("id", ids).in("status", ["approved", "suspended"]).not("tenant_id", "is", null),
    "tenants"
  );
}

export async function readTenantApplication(admin: AdminClient, applicationId: string) {
  const { data, error } = await admin
    .from("account_applications")
    .select("*")
    .eq("id", applicationId)
    .in("status", ["approved", "suspended"])
    .maybeSingle();
  if (error) throw new Error(`could not load the tenant: ${error.message}`);
  return data;
}

export async function readNamesAndSubscriptions(admin: AdminClient, applicationIds: string[], tenantIds: string[]) {
  const [businesses, identities, subscriptions] = await Promise.all([
    inBatches(applicationIds, (ids) => admin.from("application_businesses").select("*").in("application_id", ids), "businesses"),
    inBatches(
      applicationIds,
      (ids) => admin.from("application_identities").select("application_id, owner_legal_name").in("application_id", ids),
      "owners"
    ),
    inBatches(
      tenantIds,
      (ids) => admin.from("subscriptions").select("*").in("tenant_id", ids).order("created_at", { ascending: false }),
      "subscriptions"
    ),
  ]);
  return { businesses, identities, subscriptions };
}

export async function countInvoices(admin: AdminClient, tenantId: string): Promise<number> {
  const { error, count } = await admin.from("subscription_invoices").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId);
  if (error) throw new Error(`could not count invoices: ${error.message}`);
  return count ?? 0;
}

export async function readInvoices(admin: AdminClient, tenantId: string, first: number, last: number) {
  const query = admin.from("subscription_invoices").select("*").eq("tenant_id", tenantId).order("issued_at", { ascending: false }).order("id").range(first, last);
  return rows(await query, "invoices");
}

export async function countHistory(admin: AdminClient, applicationId: string): Promise<number> {
  const { error, count } = await admin.from("admin_activity_log").select("id", { count: "exact", head: true }).eq("application_id", applicationId);
  if (error) throw new Error(`could not count the history: ${error.message}`);
  return count ?? 0;
}

export async function readHistory(admin: AdminClient, applicationId: string, first: number, last: number) {
  const query = admin.from("admin_activity_log").select("*").eq("application_id", applicationId).order("created_at", { ascending: false }).order("id").range(first, last);
  return rows(await query, "the history");
}

export async function readTenantActivity(admin: AdminClient, tenantId: string) {
  const count = { count: "exact", head: true } as const;
  const [tenant, settings, staff, customers, payments] = await Promise.all([
    admin.from("tenants").select("slug").eq("id", tenantId).maybeSingle(),
    admin.from("tenant_settings").select("is_published").eq("tenant_id", tenantId).maybeSingle(),
    admin.from("staff_members").select("id", count).eq("tenant_id", tenantId).eq("active", true),
    admin.from("customers").select("id", count).eq("tenant_id", tenantId).is("archived_at", null),
    admin.from("subscription_payment_submissions").select("id", count).eq("tenant_id", tenantId).eq("status", "pending_verification"),
  ]);
  for (const result of [tenant, settings, staff, customers, payments]) {
    if (result.error) throw new Error(`could not load the tenant details: ${result.error.message}`);
  }
  return {
    slug: tenant.data?.slug ?? "",
    published: settings.data?.is_published !== false,
    staff: staff.count ?? 0,
    customers: customers.count ?? 0,
    paymentsToReview: payments.count ?? 0,
  };
}

export async function readAppointmentLimit(admin: AdminClient, tierId: string): Promise<number | null> {
  const { data, error } = await admin
    .from("tier_features")
    .select("limit_value")
    .eq("tier_id", tierId)
    .eq("feature_key", "appointments_per_month")
    .maybeSingle();
  if (error) throw new Error(`could not load the plan limit: ${error.message}`);
  return data?.limit_value ?? null;
}
