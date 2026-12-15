import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { AdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/types/database.types";
import type {
  DbReviewStatus,
  RawCustomerAppointmentRow,
} from "./mappers";
import { readPaymentStatus, type BookingStatus } from "./model";

export type AppSupabase = SupabaseClient<Database>;

export async function fetchCustomerAppointmentsForTenant(
  supabase: AppSupabase,
  userId: string,
  tenantId: string
): Promise<RawCustomerAppointmentRow[]> {
  const { data, error } = await supabase
    .from("appointments")
    .select(
      "id, tenant_id, branch_id, staff_id, starts_at, ends_at, status, notes, cancellation_reason, cancelled_at, created_at, total_cents, paid_cents, customers!inner(profile_id)"
    )
    .eq("tenant_id", tenantId)
    .eq("customers.profile_id", userId)
    .order("starts_at", { ascending: false })
    .limit(200);

  if (error) {
    throw new Error(`Failed to load customer appointments: ${error.message}`);
  }

  if (!data || data.length === 0) return [];

  const ids = data.map((row) => row.id);
  const staffIds = Array.from(
    new Set(data.map((row) => row.staff_id).filter((id): id is string => typeof id === "string" && id.length > 0))
  );
  const branchIds = Array.from(
    new Set(data.map((row) => row.branch_id).filter((id): id is string => typeof id === "string" && id.length > 0))
  );

  // customers read payments only through customer_payments, which leaves out merchant notes and reasons
  const [linesRes, staffRes, historyRes, qrRes, reviewsRes, branchesRes, paymentsRes] = await Promise.all([
    supabase
      .from("appointment_services")
      .select("id, appointment_id, line_type, item_name, service_id, package_id, addon_id, price_cents, duration_minutes")
      .eq("tenant_id", tenantId)
      .in("appointment_id", ids),
    staffIds.length > 0
      ? supabase.from("staff_members").select("id, full_name").eq("tenant_id", tenantId).in("id", staffIds)
      : Promise.resolve({ data: [], error: null }),
    supabase
      .from("appointment_status_history")
      .select("id, appointment_id, from_status, to_status, note, changed_at")
      .eq("tenant_id", tenantId)
      .in("appointment_id", ids),
    supabase
      .from("qr_passes")
      .select("appointment_id, token, expires_at, used_at")
      .eq("tenant_id", tenantId)
      .in("appointment_id", ids),
    supabase
      .from("reviews")
      .select("id, appointment_id, rating, comment, status, created_at")
      .eq("tenant_id", tenantId)
      .in("appointment_id", ids),
    branchIds.length > 0
      ? supabase.from("branches").select("id, name, address").eq("tenant_id", tenantId).in("id", branchIds)
      : Promise.resolve({ data: [], error: null }),
    supabase.rpc("customer_payments", { p_tenant_id: tenantId }),
  ]);

  if (linesRes.error) {
    throw new Error(`Failed to load customer appointment items: ${linesRes.error.message}`);
  }
  if (paymentsRes.error) {
    throw new Error(`Failed to load customer payments: ${paymentsRes.error.message}`);
  }

  const lines = linesRes.data ?? [];
  const serviceIds = Array.from(new Set(lines.map((l) => l.service_id).filter((id): id is string => typeof id === "string" && id.length > 0)));
  const packageIds = Array.from(new Set(lines.map((l) => l.package_id).filter((id): id is string => typeof id === "string" && id.length > 0)));
  const addonIds = Array.from(new Set(lines.map((l) => l.addon_id).filter((id): id is string => typeof id === "string" && id.length > 0)));

  const [servicesRes, packagesRes, addonsRes] = await Promise.all([
    serviceIds.length > 0
      ? supabase.from("services").select("id, name").eq("tenant_id", tenantId).in("id", serviceIds)
      : Promise.resolve({ data: [], error: null }),
    packageIds.length > 0
      ? supabase.from("packages").select("id, name").eq("tenant_id", tenantId).in("id", packageIds)
      : Promise.resolve({ data: [], error: null }),
    addonIds.length > 0
      ? supabase.from("service_addons").select("id, name").eq("tenant_id", tenantId).in("id", addonIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  const serviceNames = new Map((servicesRes.data ?? []).map((s) => [s.id, { name: s.name }]));
  const packageNames = new Map((packagesRes.data ?? []).map((p) => [p.id, { name: p.name }]));
  const addonNames = new Map((addonsRes.data ?? []).map((a) => [a.id, { name: a.name }]));

  const linesByAppointment = Map.groupBy(lines, (line) => line.appointment_id);
  const staffMap = new Map((staffRes.data ?? []).map((s) => [s.id, { full_name: s.full_name }]));
  const branchMap = new Map((branchesRes.data ?? []).map((b) => [b.id, { name: b.name, address: b.address }]));
  const historyByAppointment = Map.groupBy(historyRes.data ?? [], (h) => h.appointment_id);
  const qrByAppointment = Map.groupBy(qrRes.data ?? [], (q) => q.appointment_id);
  const reviewsByAppointment = Map.groupBy(reviewsRes.data ?? [], (r) => r.appointment_id);
  const paymentsByAppointment = Map.groupBy(paymentsRes.data ?? [], (p) => p.appointment_id);

  return data.map((row) => ({
    ...row,
    branches: branchMap.get(row.branch_id) ?? null,
    staff_members: staffMap.get(row.staff_id) ?? null,
    appointment_services: (linesByAppointment.get(row.id) ?? []).map((line) => ({
      ...line,
      services: line.service_id ? serviceNames.get(line.service_id) ?? null : null,
      packages: line.package_id ? packageNames.get(line.package_id) ?? null : null,
      service_addons: line.addon_id ? addonNames.get(line.addon_id) ?? null : null,
    })),
    appointment_status_history: historyByAppointment.get(row.id) ?? [],
    qr_passes: qrByAppointment.get(row.id) ?? [],
    reviews: reviewsByAppointment.get(row.id) ?? [],
    payments: paymentsByAppointment.get(row.id) ?? [],
  }));
}

export async function fetchCustomerReviewByAppointment(
  supabase: AppSupabase,
  tenantId: string,
  appointmentId: string
): Promise<{ id: string } | null> {
  const { data, error } = await supabase
    .from("reviews")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("appointment_id", appointmentId)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to check existing review: ${error.message}`);
  }
  return data;
}

export async function insertCustomerReview(
  supabase: AppSupabase,
  params: {
    tenantId: string;
    customerId: string;
    appointmentId: string;
    staffId: string | null;
    rating: number;
    comment: string;
  }
): Promise<{
  id: string;
  appointment_id: string;
  rating: number;
  comment: string | null;
  status: DbReviewStatus;
  created_at: string;
}> {
  const { data, error } = await supabase
    .from("reviews")
    .insert({
      tenant_id: params.tenantId,
      customer_id: params.customerId,
      appointment_id: params.appointmentId,
      staff_id: params.staffId,
      rating: params.rating,
      comment: params.comment.length > 0 ? params.comment : null,
      status: "pending",
      published_at: null,
    })
    .select("id, appointment_id, rating, comment, status, created_at")
    .single();

  if (error) {
    const err = new Error(error.message) as Error & { code?: string };
    err.code = error.code;
    throw err;
  }

  return {
    id: data.id,
    appointment_id: data.appointment_id ?? params.appointmentId,
    rating: data.rating,
    comment: data.comment,
    status: data.status,
    created_at: data.created_at,
  };
}

// supabase reads for a customer's own bookings. callers check who is asking first
function check(table: string, error: { code?: string } | null): void {
  if (error) throw new Error(`${table}: ${error.code ?? "failed"}`);
}

export type BookingTenant = { id: string; slug: string; open: boolean };

export async function readBookingTenant(admin: AdminClient, slug: string): Promise<BookingTenant | null> {
  const { data, error } = await admin.from("tenants").select("id, slug, status").eq("slug", slug).maybeSingle();
  check("tenants", error);
  return data ? { id: data.id, slug: data.slug, open: data.status === "active" } : null;
}

/** the appointment a manage link points at, only inside the business named in the address */
export async function readManageLink(admin: AdminClient, tenantId: string, token: string): Promise<string | null> {
  const link = await admin.from("appointment_manage_links").select("appointment_id").eq("token", token).maybeSingle();
  check("appointment_manage_links", link.error);
  if (!link.data) return null;
  const appointment = await admin.from("appointments").select("id").eq("tenant_id", tenantId).eq("id", link.data.appointment_id).maybeSingle();
  check("appointments", appointment.error);
  return appointment.data?.id ?? null;
}

export async function createManageLink(admin: AdminClient, appointmentId: string): Promise<string> {
  const { data, error } = await admin.rpc("appointment_manage_link", { p_appointment_id: appointmentId });
  check("appointment_manage_link", error);
  if (!data) throw new Error("appointment_manage_link: empty");
  return data;
}

export type BookingRow = {
  id: string;
  status: BookingStatus;
  startsAt: string;
  endsAt: string;
  timezone: string;
  totalCents: number;
  services: string[];
  serviceIds: string[];
  staffName: string | null;
  branchName: string | null;
  address: string | null;
  lines: { serviceId: string; name: string; durationMinutes: number; priceCents: number }[];
  notes: string | null;
  createdAt: string;
  cancelledAt: string | null;
  cancellationReason: string | null;
  paymentStatus: "unpaid" | "partial" | "paid";
  payments: { id: string; amountCents: number; method: string; reference: string; paidAt: string }[];
};

const COLUMNS = "id, status, starts_at, ends_at, timezone, total_cents, staff_id, branch_id, notes, created_at, cancelled_at, cancellation_reason, payment_status, customers!inner(profile_id)";
const LIST_LIMIT = 200;

/** one booking by id, or every booking of one signed-in customer */
export async function readBookingRows(
  admin: AdminClient,
  tenantId: string,
  scope: { appointmentId: string } | { profileId: string },
): Promise<BookingRow[]> {
  const base = admin.from("appointments").select(COLUMNS).eq("tenant_id", tenantId);
  const scoped = "appointmentId" in scope ? base.eq("id", scope.appointmentId) : base.eq("customers.profile_id", scope.profileId);
  const { data, error } = await scoped.order("starts_at", { ascending: false }).limit(LIST_LIMIT);
  check("appointments", error);
  const rows = data ?? [];
  if (!rows.length) return [];

  const ids = rows.map((row) => row.id);
  const staffIds = [...new Set(rows.flatMap((row) => (row.staff_id ? [row.staff_id] : [])))];
  const [lines, staff, branches, tenant, settings, payments] = await Promise.all([
    admin.from("appointment_services").select("appointment_id, service_id, item_name, duration_minutes, price_cents").eq("tenant_id", tenantId).in("appointment_id", ids),
    admin.from("staff_members").select("id, full_name").eq("tenant_id", tenantId).in("id", staffIds),
    admin.from("branches").select("id, name, address, is_default").eq("tenant_id", tenantId),
    admin.from("tenants").select("address").eq("id", tenantId).maybeSingle(),
    admin.from("tenant_settings").select("street_address, city_province, postal_code").eq("tenant_id", tenantId).maybeSingle(),
    admin.from("payments").select("id, appointment_id, amount_cents, method, reference, reference_number, paid_at, created_at").eq("tenant_id", tenantId).eq("status", "paid").in("appointment_id", ids),
  ]);
  check("appointment_services", lines.error);
  check("staff_members", staff.error);
  check("branches", branches.error);
  check("tenants", tenant.error);
  check("tenant_settings", settings.error);
  check("payments", payments.error);
  // the same address the booking emails show
  const street = [settings.data?.street_address, settings.data?.city_province, settings.data?.postal_code].filter(Boolean).join(", ");

  const serviceIds = [...new Set((lines.data ?? []).flatMap((line) => (line.service_id ? [line.service_id] : [])))];
  const services = serviceIds.length
    ? await admin.from("services").select("id, name").eq("tenant_id", tenantId).in("id", serviceIds)
    : { data: [], error: null };
  check("services", services.error);

  const serviceName = new Map((services.data ?? []).map((service) => [service.id, service.name]));
  const staffName = new Map((staff.data ?? []).map((member) => [member.id, member.full_name]));
  const branchById = new Map((branches.data ?? []).map((branch) => [branch.id, branch]));

  return rows.map((row) => {
    const rowLines = (lines.data ?? []).filter((line) => line.appointment_id === row.id);
    const ownServiceIds = rowLines.flatMap((line) => (line.service_id ? [line.service_id] : []));
    const branch = row.branch_id ? branchById.get(row.branch_id) : undefined;
    return {
      id: row.id,
      status: row.status,
      startsAt: row.starts_at,
      endsAt: row.ends_at,
      timezone: row.timezone ?? "Asia/Manila",
      totalCents: row.total_cents,
      serviceIds: ownServiceIds,
      services: rowLines.flatMap((line) => (line.service_id ? serviceName.get(line.service_id) : null) ?? line.item_name ?? []),
      staffName: row.staff_id ? (staffName.get(row.staff_id) ?? null) : null,
      branchName: branch && !branch.is_default ? branch.name : null,
      address: (branch && !branch.is_default ? branch.address : null) || street || tenant.data?.address || null,
      lines: rowLines.map((line) => ({
        serviceId: line.service_id ?? "",
        name: (line.service_id ? serviceName.get(line.service_id) : null) ?? line.item_name ?? "Service",
        durationMinutes: line.duration_minutes,
        priceCents: line.price_cents,
      })),
      notes: row.notes,
      createdAt: row.created_at,
      cancelledAt: row.cancelled_at,
      cancellationReason: row.cancellation_reason,
      paymentStatus: readPaymentStatus(row.payment_status),
      payments: (payments.data ?? []).filter((payment) => payment.appointment_id === row.id).map((payment) => ({
        id: payment.id,
        amountCents: payment.amount_cents,
        method: payment.method,
        reference: payment.reference_number || payment.reference || payment.id.slice(0, 8).toUpperCase(),
        paidAt: payment.paid_at ?? payment.created_at,
      })),
    };
  });
}

export async function fetchTenantClosedWeekdays(
  supabase: AppSupabase,
  tenantId: string
): Promise<number[]> {
  try {
    const { data, error } = await supabase
      .from("business_hours")
      .select("day_of_week, opens_at, closes_at, is_closed, branch_id")
      .eq("tenant_id", tenantId);
    if (error || !data || data.length === 0) return [];
    const defaultRows = data.filter((row) => row.branch_id === null);
    const source = defaultRows.length > 0 ? defaultRows : data;
    const byDay = Map.groupBy(source, (row) => row.day_of_week);
    const closed: number[] = [];
    for (const [weekday, entries] of byDay.entries()) {
      const allClosed = entries.every(
        (entry) => entry.is_closed || !entry.opens_at || !entry.closes_at
      );
      if (allClosed) closed.push(weekday);
    }
    return closed;
  } catch {
    return [];
  }
}

/** the name on the customer record, which also proves the account belongs to this business */
export async function readCustomerRecord(admin: AdminClient, tenantId: string, profileId: string): Promise<{ name: string; phone: string } | null> {
  const { data, error } = await admin
    .from("customers")
    .select("full_name, phone")
    .eq("tenant_id", tenantId)
    .eq("profile_id", profileId)
    .is("archived_at", null)
    .order("created_at")
    .limit(1)
    .maybeSingle();
  check("customers", error);
  return data ? { name: data.full_name, phone: data.phone ?? "" } : null;
}
