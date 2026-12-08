// reads what an appointment email shows. the business comes from the queued row, never from a person
import "server-only";
import type { AdminClient } from "@/lib/supabase/admin";
import { appointmentDetails } from "./appointment-email-model";
import type { AppointmentDetails } from "./appointment-email-model";

function check(table: string, error: { code?: string } | null): void {
  if (error) throw new Error(`${table}: ${error.code ?? "failed"}`);
}

/** null when the appointment is gone */
export async function readAppointmentDetails(admin: AdminClient, tenantId: string, appointmentId: string): Promise<AppointmentDetails | null> {
  const appointment = await admin
    .from("appointments")
    .select("id, status, starts_at, timezone, total_cents, staff_id, branch_id")
    .eq("tenant_id", tenantId)
    .eq("id", appointmentId)
    .maybeSingle();
  check("appointments", appointment.error);
  const row = appointment.data;
  if (!row) return null;

  const [lines, staff, branch, tenant, settings] = await Promise.all([
    admin.from("appointment_services").select("service_id, item_name").eq("tenant_id", tenantId).eq("appointment_id", row.id),
    row.staff_id ? admin.from("staff_members").select("full_name").eq("tenant_id", tenantId).eq("id", row.staff_id).maybeSingle() : null,
    row.branch_id ? admin.from("branches").select("name, address, phone, is_default").eq("tenant_id", tenantId).eq("id", row.branch_id).maybeSingle() : null,
    admin.from("tenants").select("address, phone, brand_color, secondary_color, accent_color").eq("id", tenantId).maybeSingle(),
    admin.from("tenant_settings").select("typography, phone_number, street_address, city_province, postal_code").eq("tenant_id", tenantId).maybeSingle(),
  ]);
  check("appointment_services", lines.error);
  check("tenants", tenant.error);
  check("tenant_settings", settings.error);

  const ids = (lines.data ?? []).flatMap((line) => (line.service_id ? [line.service_id] : []));
  const services = ids.length ? await admin.from("services").select("id, name").eq("tenant_id", tenantId).in("id", ids) : null;
  check("services", services?.error ?? null);
  const serviceName = new Map((services?.data ?? []).map((service) => [service.id, service.name]));

  // the main branch is the business itself, so it is not named
  const other = branch?.data && !branch.data.is_default ? branch.data : null;
  const street = [settings.data?.street_address, settings.data?.city_province, settings.data?.postal_code].filter(Boolean).join(", ");

  return appointmentDetails.parse({
    id: row.id,
    status: row.status,
    startsAt: row.starts_at,
    timezone: row.timezone,
    totalCents: row.total_cents,
    services: (lines.data ?? []).flatMap((line) => (line.service_id ? serviceName.get(line.service_id) : null) ?? line.item_name ?? []),
    staffName: staff?.data?.full_name ?? null,
    branchName: other?.name ?? null,
    address: other?.address || street || tenant.data?.address || null,
    phone: other?.phone || settings.data?.phone_number || tenant.data?.phone || null,
    brandColor: tenant.data?.brand_color ?? null,
    secondaryColor: tenant.data?.secondary_color ?? null,
    accentColor: tenant.data?.accent_color ?? null,
    typography: settings.data?.typography ?? null,
  });
}
