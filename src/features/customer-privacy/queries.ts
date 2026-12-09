import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

// the generated types predate these functions and the log table
const untyped = (supabase: Supabase): SupabaseClient => supabase;

export async function rpcExport(supabase: Supabase, tenantId: string, customerId: string) {
  return untyped(supabase).rpc("export_customer_data", { p_tenant_id: tenantId, p_customer_id: customerId });
}

export async function rpcErase(supabase: Supabase, tenantId: string, customerId: string) {
  return untyped(supabase).rpc("erase_customer_data", { p_tenant_id: tenantId, p_customer_id: customerId });
}

const logRow = z.object({ id: z.string(), kind: z.enum(["export", "erasure"]), created_at: z.string() });

export async function readPrivacyLog(supabase: Supabase, tenantId: string, customerId: string) {
  const { data, error } = await untyped(supabase)
    .from("customer_privacy_log")
    .select("id, kind, created_at")
    .eq("tenant_id", tenantId)
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw new Error(`could not load privacy log: ${error.message}`);
  return z.array(logRow).parse(data);
}
