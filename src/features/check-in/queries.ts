import "server-only";
import type { PostgrestMaybeSingleResponse } from "@supabase/supabase-js";
import type { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database.types";

type Client = Awaited<ReturnType<typeof createClient>>;
type Tables = Database["public"]["Tables"];

export async function loadCheckInMembership(
  client: Client, tenantId: string, userId: string,
): Promise<PostgrestMaybeSingleResponse<Pick<Tables["tenant_memberships"]["Row"], "role">>> {
  return client.from("tenant_memberships").select("role")
    .eq("tenant_id", tenantId).eq("profile_id", userId).maybeSingle();
}

export async function markAppointmentCheckedIn(
  client: Client, tenantId: string, appointmentId: string,
): Promise<PostgrestMaybeSingleResponse<Pick<Tables["appointments"]["Row"], "id">>> {
  return client.from("appointments").update({ status: "checked_in" })
    .eq("tenant_id", tenantId).eq("id", appointmentId).eq("status", "confirmed")
    .select("id").maybeSingle();
}

export async function loadCheckInStatus(
  client: Client, tenantId: string, appointmentId: string,
): Promise<PostgrestMaybeSingleResponse<Pick<Tables["appointments"]["Row"], "status">>> {
  return client.from("appointments").select("status")
    .eq("tenant_id", tenantId).eq("id", appointmentId).maybeSingle();
}
