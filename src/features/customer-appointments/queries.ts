// supabase reads for a customer's own bookings. callers check who is asking first
import "server-only";
import type { AdminClient } from "@/lib/supabase/admin";
import type { BookingStatus } from "./model";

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
      paymentStatus: row.payment_status,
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
