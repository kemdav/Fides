import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import type {
  DbReviewStatus,
  RawCustomerAppointmentRow,
} from "./mappers";

export type AppSupabase = SupabaseClient<Database>;

export async function fetchCustomerAppointmentsForTenant(
  supabase: AppSupabase,
  userId: string,
  tenantId: string
): Promise<RawCustomerAppointmentRow[]> {
  const { data, error } = await supabase
    .from("appointments")
    .select(
      `
        id,
        tenant_id,
        branch_id,
        staff_id,
        starts_at,
        ends_at,
        status,
        notes,
        cancellation_reason,
        cancelled_at,
        created_at,
        total_cents,
        paid_cents,
        customers!inner(profile_id),
        staff_members(full_name),
        appointment_services(
          id,
          line_type,
          item_name,
          service_id,
          package_id,
          addon_id,
          price_cents,
          duration_minutes,
          services(name),
          packages(name),
          service_addons(name)
        ),
        payments(id, amount_cents, method, status, reference, reference_number, paid_at),
        appointment_status_history(id, from_status, to_status, note, changed_at),
        qr_passes(token, expires_at, used_at),
        reviews(id, rating, comment, status, created_at)
      `
    )
    .eq("tenant_id", tenantId)
    .eq("customers.profile_id", userId)
    .order("starts_at", { ascending: false });

  if (error) {
    throw new Error(`Failed to load customer appointments: ${error.message}`);
  }

  const rows: RawCustomerAppointmentRow[] = (data ?? []).map((row) => ({
    ...row,
    branches: null,
  }));
  if (rows.length === 0) return [];

  const branchIds = Array.from(
    new Set(
      rows
        .map((row) => row.branch_id)
        .filter((id): id is string => typeof id === "string" && id.length > 0)
    )
  );

  const branchMap = new Map<string, { name: string; address: string | null }>();
  if (branchIds.length > 0) {
    const { data: branches, error: branchError } = await supabase
      .from("branches")
      .select("id, name, address")
      .eq("tenant_id", tenantId)
      .in("id", branchIds);

    if (!branchError && branches) {
      for (const branch of branches) {
        branchMap.set(branch.id, {
          name: branch.name,
          address: branch.address,
        });
      }
    }
  }

  return rows.map((row) => ({
    ...row,
    branches: branchMap.get(row.branch_id) ?? null,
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
