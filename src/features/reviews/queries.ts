import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { getAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database.types";
import type { DbReviewJoinRow } from "./mappers";
import type { ListMerchantReviewsInput, ReviewStatus } from "./schema";

export type AppSupabase = SupabaseClient<Database>;

const REVIEW_JOIN_SELECT = `
  id,
  tenant_id,
  customer_id,
  appointment_id,
  staff_id,
  rating,
  comment,
  status,
  published_at,
  merchant_reply,
  replied_at,
  replied_by,
  created_at,
  updated_at,
  customers ( full_name ),
  staff_members ( full_name ),
  appointments (
    starts_at,
    appointment_services (
      services ( name )
    )
  )
` as const;

type RawJoinRow = {
  id: string;
  tenant_id: string;
  customer_id: string;
  appointment_id: string | null;
  staff_id: string | null;
  rating: number;
  comment: string | null;
  status: ReviewStatus;
  published_at: string | null;
  merchant_reply: string | null;
  replied_at: string | null;
  replied_by: string | null;
  created_at: string;
  updated_at: string;
  customers: { full_name: string } | { full_name: string }[] | null;
  staff_members: { full_name: string } | { full_name: string }[] | null;
  appointments:
    | {
        starts_at: string;
        appointment_services: {
          services: { name: string } | { name: string }[] | null;
        }[];
      }
    | {
        starts_at: string;
        appointment_services: {
          services: { name: string } | { name: string }[] | null;
        }[];
      }[]
    | null;
};

function firstOf<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function normalizeReviewJoinRow(row: RawJoinRow): DbReviewJoinRow {
  const customer = firstOf(row.customers);
  const staff = firstOf(row.staff_members);
  const appointment = firstOf(row.appointments);

  const serviceNames = (appointment?.appointment_services ?? [])
    .map((line) => firstOf(line.services)?.name?.trim() ?? "")
    .filter((name) => name.length > 0);

  return {
    id: row.id,
    tenant_id: row.tenant_id,
    customer_id: row.customer_id,
    appointment_id: row.appointment_id,
    staff_id: row.staff_id,
    rating: row.rating,
    comment: row.comment,
    status: row.status,
    published_at: row.published_at,
    merchant_reply: row.merchant_reply,
    replied_at: row.replied_at,
    replied_by: row.replied_by,
    created_at: row.created_at,
    updated_at: row.updated_at,
    customer_full_name: customer?.full_name ?? null,
    staff_full_name: staff?.full_name ?? null,
    service_name: serviceNames.length > 0 ? serviceNames.join(", ") : null,
    appointment_starts_at: appointment?.starts_at ?? null,
  };
}

export type OwnedAppointmentForReview = {
  id: string;
  customerId: string;
  staffId: string;
  status: Database["public"]["Enums"]["appointment_status"];
  tenantSlug: string | null;
};

export async function findCustomerCompletedAppointment(
  supabase: AppSupabase,
  userId: string,
  tenantId: string,
  appointmentId: string,
): Promise<OwnedAppointmentForReview | null> {
  const { data, error } = await supabase
    .from("appointments")
    .select("id, customer_id, staff_id, status, tenants(slug), customers!inner(id, profile_id)")
    .eq("tenant_id", tenantId)
    .eq("id", appointmentId)
    .eq("customers.profile_id", userId)
    .maybeSingle();

  if (error) {
    throw error;
  }
  if (!data || !data.customer_id) return null;

  const tenant = firstOf(data.tenants);
  return {
    id: data.id,
    customerId: data.customer_id,
    staffId: data.staff_id,
    status: data.status,
    tenantSlug: tenant?.slug ?? null,
  };
}

export async function findExistingReviewByAppointment(
  supabase: AppSupabase,
  tenantId: string,
  appointmentId: string,
): Promise<{ id: string } | null> {
  const { data, error } = await supabase
    .from("reviews")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("appointment_id", appointmentId)
    .maybeSingle();

  if (error) {
    throw error;
  }
  return data ? { id: data.id } : null;
}

export async function insertCustomerReview(
  supabase: AppSupabase,
  params: {
    tenantId: string;
    customerId: string;
    appointmentId: string;
    staffId: string | null;
    rating: number;
    comment: string | null;
  },
): Promise<{ id: string; status: ReviewStatus }> {
  const { data, error } = await supabase
    .from("reviews")
    .insert({
      tenant_id: params.tenantId,
      customer_id: params.customerId,
      appointment_id: params.appointmentId,
      staff_id: params.staffId,
      rating: params.rating,
      comment: params.comment,
      status: "pending",
      published_at: null,
    })
    .select("id, status")
    .single();

  if (error) {
    throw error;
  }
  return { id: data.id, status: data.status };
}

export async function listTenantReviewsForModeration(
  supabase: AppSupabase,
  tenantId: string,
  filters: Omit<ListMerchantReviewsInput, "tenantId">,
): Promise<DbReviewJoinRow[]> {
  let query = supabase
    .from("reviews")
    .select(REVIEW_JOIN_SELECT)
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false });

  if (filters.status !== "all") {
    query = query.eq("status", filters.status);
  }
  if (filters.rating !== undefined) {
    query = query.eq("rating", filters.rating);
  }

  const { data, error } = await query;
  if (error) {
    throw error;
  }

  const rows = (data ?? []).map((row) => normalizeReviewJoinRow(row));
  const search = filters.search?.toLowerCase();
  if (!search) return rows;

  return rows.filter((row) => {
    const customer = (row.customer_full_name ?? "").toLowerCase();
    const service = (row.service_name ?? "").toLowerCase();
    const staff = (row.staff_full_name ?? "").toLowerCase();
    const comment = (row.comment ?? "").toLowerCase();
    return (
      customer.includes(search) ||
      service.includes(search) ||
      staff.includes(search) ||
      comment.includes(search)
    );
  });
}

export async function findTenantReviewById(
  supabase: AppSupabase,
  tenantId: string,
  reviewId: string,
): Promise<{
  id: string;
  tenant_id: string;
  status: ReviewStatus;
  published_at: string | null;
  merchant_reply: string | null;
  replied_at: string | null;
  replied_by: string | null;
  tenant_slug: string | null;
} | null> {
  const { data, error } = await supabase
    .from("reviews")
    .select("id, tenant_id, status, published_at, merchant_reply, replied_at, replied_by, tenants(slug)")
    .eq("tenant_id", tenantId)
    .eq("id", reviewId)
    .maybeSingle();

  if (error) {
    throw error;
  }
  if (!data) return null;

  const tenant = firstOf(data.tenants);
  return {
    id: data.id,
    tenant_id: data.tenant_id,
    status: data.status,
    published_at: data.published_at,
    merchant_reply: data.merchant_reply,
    replied_at: data.replied_at,
    replied_by: data.replied_by,
    tenant_slug: tenant?.slug ?? null,
  };
}

export async function updateReviewModerationStatus(
  supabase: AppSupabase,
  tenantId: string,
  reviewId: string,
  status: "published" | "hidden",
  publishedAt: string | null,
): Promise<{ id: string; status: ReviewStatus; published_at: string | null } | null> {
  const { data, error } = await supabase
    .from("reviews")
    .update({ status, published_at: publishedAt })
    .eq("tenant_id", tenantId)
    .eq("id", reviewId)
    .select("id, status, published_at")
    .maybeSingle();

  if (error) {
    throw error;
  }
  return data;
}

export async function updateReviewMerchantReply(
  supabase: AppSupabase,
  tenantId: string,
  reviewId: string,
  merchantReply: string | null,
  repliedAt: string | null,
  repliedBy: string | null,
): Promise<{ id: string; merchant_reply: string | null; replied_at: string | null } | null> {
  const { data, error } = await supabase
    .from("reviews")
    .update({
      merchant_reply: merchantReply,
      replied_at: repliedAt,
      replied_by: repliedBy,
    })
    .eq("tenant_id", tenantId)
    .eq("id", reviewId)
    .select("id, merchant_reply, replied_at")
    .maybeSingle();

  if (error) {
    throw error;
  }
  return data;
}

export async function listPublicPublishedReviews(
  tenantId: string,
): Promise<DbReviewJoinRow[]> {
  if (!tenantId) return [];

  // Admin client is used here only to project safe public customer display names
  // and service/staff labels without granting anon access to public.customers.
  // Results are strictly scoped to published reviews of active tenants.
  const reader = getAdminClient() ?? (await createClient());

  const { data, error } = await reader
    .from("reviews")
    .select(`
      ${REVIEW_JOIN_SELECT},
      tenants!inner ( status )
    `)
    .eq("tenant_id", tenantId)
    .eq("status", "published")
    .eq("tenants.status", "active")
    .order("published_at", { ascending: false });

  if (error || !data) {
    return [];
  }

  return data.map((row) => normalizeReviewJoinRow(row));
}
