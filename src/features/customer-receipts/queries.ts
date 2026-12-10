import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import { bookingReference, paymentCountsAsPaid } from "./model";
import type { ReceiptAppointmentRow, ReceiptPaymentRow, ReceiptSummaryRow } from "./model";

type Client = SupabaseClient<Database>;

// every read here runs as the signed-in customer, so RLS (payments_customer_select,
// appointments_customer_read_own, appointment_services_customer_read_own) is the boundary.
// the column lists leave out merchant notes, customer notes and refund or void reasons on purpose.

export async function findCustomer(supabase: Client, tenantId: string, userId: string): Promise<{ id: string; name: string } | null> {
  const { data, error } = await supabase.from("customers").select("id, full_name")
    .eq("tenant_id", tenantId).eq("profile_id", userId).is("archived_at", null)
    .order("created_at").limit(1).maybeSingle();
  if (error) throw error;
  return data ? { id: data.id, name: data.full_name } : null;
}

const PAYMENT_COLUMNS = "id, appointment_id, amount_cents, net_cents, vat_cents, method, status, reference, reference_number, paid_at, created_at, refunded_at, voided_at";
const SHOWN_STATUSES: ReceiptPaymentRow["status"][] = ["paid", "partial", "refunded", "voided"];

function toPaymentRow(row: {
  id: string; appointment_id: string | null; amount_cents: number; net_cents: number; vat_cents: number; method: string;
  status: string; reference: string | null; reference_number: string | null; paid_at: string | null; created_at: string;
  refunded_at: string | null; voided_at: string | null;
}): ReceiptPaymentRow | null {
  if (!row.appointment_id) return null;
  const status = SHOWN_STATUSES.find((value) => value === row.status);
  if (!status) return null;
  return {
    id: row.id, appointmentId: row.appointment_id, amountCents: row.amount_cents, netCents: row.net_cents, vatCents: row.vat_cents,
    method: row.method, status, reference: row.reference_number || row.reference || bookingReference(row.id),
    paidAt: row.paid_at ?? row.created_at, refundedAt: row.refunded_at, voidedAt: row.voided_at,
  };
}

export async function findPayments(supabase: Client, tenantId: string, customerId: string): Promise<ReceiptPaymentRow[]> {
  const { data, error } = await supabase.from("payments").select(PAYMENT_COLUMNS)
    .eq("tenant_id", tenantId).eq("customer_id", customerId).in("status", SHOWN_STATUSES)
    .order("paid_at", { ascending: false }).limit(500);
  if (error) throw error;
  return (data ?? []).flatMap((row) => toPaymentRow(row) ?? []);
}

export async function findPayment(supabase: Client, tenantId: string, customerId: string, paymentId: string): Promise<ReceiptPaymentRow | null> {
  const { data, error } = await supabase.from("payments").select(PAYMENT_COLUMNS)
    .eq("tenant_id", tenantId).eq("customer_id", customerId).eq("id", paymentId).maybeSingle();
  if (error) throw error;
  return data ? toPaymentRow(data) : null;
}

type DefaultBranchAddress = { address: string | null };

/** the bookings those payments belong to, with their services, specialist and branch */
export async function findAppointments(supabase: Client, tenantId: string, customerId: string, ids: readonly string[], fallback: DefaultBranchAddress): Promise<ReceiptAppointmentRow[]> {
  if (ids.length === 0) return [];
  const [appointments, branches] = await Promise.all([
    supabase.from("appointments")
      .select("id, starts_at, total_cents, branch_id, staff_members(full_name), appointment_services(item_name, price_cents, services(name))")
      .eq("tenant_id", tenantId).eq("customer_id", customerId).in("id", ids as string[]),
    supabase.from("branches").select("id, name, address, is_default").eq("tenant_id", tenantId),
  ]);
  if (appointments.error) throw appointments.error;
  if (branches.error) throw branches.error;
  const branchById = new Map((branches.data ?? []).map((branch) => [branch.id, branch]));
  return (appointments.data ?? []).map((row) => {
    const branch = row.branch_id ? branchById.get(row.branch_id) : undefined;
    const staff = Array.isArray(row.staff_members) ? row.staff_members[0] : row.staff_members;
    return {
      id: row.id, startsAt: row.starts_at, totalCents: row.total_cents,
      staffName: staff?.full_name ?? null,
      branchName: branch && !branch.is_default ? branch.name : null,
      address: (branch && !branch.is_default ? branch.address : null) || fallback.address,
      lines: row.appointment_services.map((line) => {
        const service = Array.isArray(line.services) ? line.services[0] : line.services;
        return { name: service?.name ?? line.item_name ?? "Service", priceCents: line.price_cents };
      }),
    };
  });
}

/** every booking of this customer with only what the receipt cards need */
export async function findSummaryRows(supabase: Client, tenantId: string, customerId: string): Promise<ReceiptSummaryRow[]> {
  const { data, error } = await supabase.from("appointments")
    .select("status, total_cents, payment_status, payments(amount_cents, status)")
    .eq("tenant_id", tenantId).eq("customer_id", customerId);
  if (error) throw error;
  return (data ?? []).map((row) => ({
    status: row.status,
    totalCents: row.total_cents,
    paymentStatus: row.payment_status,
    paidAmounts: row.payments.filter((payment) => paymentCountsAsPaid(payment.status)).map((payment) => payment.amount_cents),
  }));
}
