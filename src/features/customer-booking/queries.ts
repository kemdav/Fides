import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Tables } from "@/types/database.types";

type SessionClient = SupabaseClient<Database>;

export type CustomerBookingIdentity = Pick<
  Tables<"customers">,
  "full_name" | "email" | "phone"
>;

export async function findCustomerBookingIdentity(
  supabase: SessionClient,
  tenantId: string,
  userId: string
): Promise<CustomerBookingIdentity | null> {
  const [membershipResult, customerResult] = await Promise.all([
    supabase
      .from("tenant_memberships")
      .select("role")
      .eq("tenant_id", tenantId)
      .eq("profile_id", userId)
      .maybeSingle(),
    supabase
      .from("customers")
      .select("full_name, email, phone")
      .eq("tenant_id", tenantId)
      .eq("profile_id", userId)
      .is("archived_at", null)
      .maybeSingle(),
  ]);

  if (membershipResult.error) throw membershipResult.error;
  if (customerResult.error) throw customerResult.error;
  // customers link via `customers.profile_id` and may have no `tenant_memberships` row; exclude tenant operators
  if (membershipResult.data && membershipResult.data.role !== "customer") return null;
  return customerResult.data;
}
