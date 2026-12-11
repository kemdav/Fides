import "server-only";
import type { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/database.types";

export type PaymentsDashboardClient = Awaited<ReturnType<typeof createClient>>;

export async function readViewerName(db: PaymentsDashboardClient, userId: string): Promise<string | undefined> {
  const { data } = await db.from("profiles").select("full_name").eq("id", userId).maybeSingle();
  return data?.full_name?.trim() || undefined;
}

type DashboardPayment = Pick<Tables<"payments">,
  "id" | "appointment_id" | "customer_id" | "amount_cents" | "method" | "status" |
  "reference" | "reference_number" | "notes" | "paid_at" | "created_by" | "created_at" |
  "recorded_by" | "void_reason" | "voided_at" | "refund_reason" | "refunded_at" | "net_cents" | "vat_cents"
>;

type DashboardAppointment = Pick<Tables<"appointments">,
  "id" | "starts_at" | "status" | "total_cents" | "notes" | "customer_id"
> & {
  customers: Pick<Tables<"customers">, "full_name"> | null;
  staff_members: Pick<Tables<"staff_members">, "full_name"> | null;
  appointment_services: {
    line_type: string;
    item_name: string | null;
    services: Pick<Tables<"services">, "name"> | null;
    packages: Pick<Tables<"packages">, "name"> | null;
    service_addons: Pick<Tables<"service_addons">, "name"> | null;
  }[];
  payments: Pick<Tables<"payments">, "amount_cents" | "status">[];
};

const PAYMENT_COLUMNS = "id, appointment_id, customer_id, amount_cents, method, status, reference, reference_number, notes, paid_at, created_by, created_at, recorded_by, void_reason, voided_at, refund_reason, refunded_at, net_cents, vat_cents";

// a payment belongs to a branch through its appointment, so the branch view joins it in
function readPayments(db: PaymentsDashboardClient, tenantId: string, branchId: string | null) {
  if (!branchId) {
    return db.from("payments").select(PAYMENT_COLUMNS).eq("tenant_id", tenantId)
      .order("paid_at", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false });
  }
  return db.from("payments").select(`${PAYMENT_COLUMNS}, appointments!inner(branch_id)`)
    .eq("tenant_id", tenantId).eq("appointments.branch_id", branchId)
    .order("paid_at", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false });
}

export async function readDashboardRows(db: PaymentsDashboardClient, tenantId: string, branchId: string | null): Promise<{
  vatRatePercent: number;
  paymentsList: DashboardPayment[];
  appointmentsList: DashboardAppointment[];
}> {
  const [settings, payments, appointments] = await Promise.all([
    db.from("tenant_settings").select("vat_rate_percent").eq("tenant_id", tenantId).maybeSingle(),
    readPayments(db, tenantId, branchId),
    db.from("appointments").select(`
      id, starts_at, status, total_cents, notes, customer_id,
      customers(full_name), staff_members(full_name),
      appointment_services(line_type, item_name, services(name), packages(name), service_addons(name)), payments(amount_cents, status)
    `).eq("tenant_id", tenantId).match(branchId ? { branch_id: branchId } : {}).neq("status", "cancelled").order("starts_at", { ascending: false }),
  ]);

  if (settings.error || payments.error || appointments.error) {
    throw new Error("Could not load the payments dashboard.");
  }
  return {
    vatRatePercent: Number(settings.data?.vat_rate_percent ?? 12),
    paymentsList: payments.data,
    appointmentsList: appointments.data,
  };
}

export async function readDashboardNames(
  db: PaymentsDashboardClient,
  tenantId: string,
  customerIds: string[],
  recorderIds: string[],
): Promise<{ customerMap: Map<string, string>; profileMap: Map<string, string> }> {
  const [customers, profiles] = await Promise.all([
    customerIds.length ? db.from("customers").select("id, full_name").eq("tenant_id", tenantId).in("id", customerIds) : null,
    recorderIds.length ? db.from("profiles").select("id, full_name").in("id", recorderIds) : null,
  ]);
  return {
    customerMap: new Map((customers?.data ?? []).map(({ id, full_name }) => [id, full_name?.trim() ?? ""])),
    profileMap: new Map((profiles?.data ?? []).map(({ id, full_name }) => [id, full_name?.trim() ?? ""])),
  };
}
