import "server-only";
import type { AdminClient } from "@/lib/supabase/admin";

// the api returns at most 1000 rows per request, and ids travel in the url
const PAGE = 1000;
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

export async function readTenantApplications(admin: AdminClient) {
  const all = [];
  for (let from = 0; ; from += PAGE) {
    const page = rows(
      await admin
        .from("account_applications")
        .select("*")
        .in("status", ["approved", "suspended"])
        .not("tenant_id", "is", null)
        .order("approved_at", { ascending: false })
        .order("id")
        .range(from, from + PAGE - 1),
      "tenants"
    );
    all.push(...page);
    if (page.length < PAGE) return all;
  }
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

export async function readTenantActivity(admin: AdminClient, tenantId: string, applicationId: string, monthStart: string, monthEnd: string) {
  const count = { count: "exact", head: true } as const;
  const [tenant, settings, staff, appointments, customers, invoices, payments, history] = await Promise.all([
    admin.from("tenants").select("slug").eq("id", tenantId).maybeSingle(),
    admin.from("tenant_settings").select("is_published").eq("tenant_id", tenantId).maybeSingle(),
    admin.from("staff_members").select("id", count).eq("tenant_id", tenantId).eq("active", true),
    admin
      .from("appointments")
      .select("id", count)
      .eq("tenant_id", tenantId)
      .gte("starts_at", monthStart)
      .lt("starts_at", monthEnd)
      .neq("status", "cancelled"),
    admin.from("customers").select("id", count).eq("tenant_id", tenantId).is("archived_at", null),
    admin.from("subscription_invoices").select("*").eq("tenant_id", tenantId).order("issued_at", { ascending: false }).limit(10),
    admin.from("subscription_payment_submissions").select("id", count).eq("tenant_id", tenantId).eq("status", "pending_verification"),
    admin.from("admin_activity_log").select("*").eq("application_id", applicationId).order("created_at", { ascending: false }).limit(20),
  ]);
  for (const result of [tenant, settings, staff, appointments, customers, invoices, payments, history]) {
    if (result.error) throw new Error(`could not load the tenant details: ${result.error.message}`);
  }
  return {
    slug: tenant.data?.slug ?? "",
    published: settings.data?.is_published !== false,
    staff: staff.count ?? 0,
    appointments: appointments.count ?? 0,
    customers: customers.count ?? 0,
    invoices: invoices.data ?? [],
    paymentsToReview: payments.count ?? 0,
    history: history.data ?? [],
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
