import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { AdminClient } from "@/lib/supabase/admin";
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

// server-only work that needs the service role: the ledger and account cleanup
type Admin = AdminClient;
const untypedAdmin = (admin: Admin): SupabaseClient => admin;

const unledgeredRow = z.object({ id: z.string(), tenant_id: z.string(), customer_id: z.string().nullable(), created_at: z.string() });

export async function readUnledgered(admin: Admin) {
  const { data, error } = await untypedAdmin(admin)
    .from("customer_privacy_log")
    .select("id, tenant_id, customer_id, created_at")
    .eq("kind", "erasure")
    .is("ledgered_at", null)
    .order("created_at")
    .limit(200);
  if (error) throw new Error(`could not read the erasure log: ${error.message}`);
  return z.array(unledgeredRow).parse(data);
}

export async function writeLedgerFile(admin: Admin, bucket: string, path: string, body: string): Promise<void> {
  const { error } = await admin.storage.from(bucket).upload(path, new Blob([body], { type: "application/json" }), { upsert: true, contentType: "application/json" });
  if (error) throw new Error(`could not write the ledger: ${error.message}`);
}

export async function markLedgered(admin: Admin, ids: readonly string[]): Promise<void> {
  if (ids.length === 0) return;
  const { error } = await untypedAdmin(admin).from("customer_privacy_log").update({ ledgered_at: new Date().toISOString() }).in("id", [...ids]);
  if (error) throw new Error(`could not mark the ledger: ${error.message}`);
}

const cleanupRow = z.object({ log_id: z.string(), profile_id: z.string() });

/** accounts an erasure unlinked that are still waiting to be checked and removed */
export async function readPendingCleanups(admin: Admin) {
  const { data, error } = await untypedAdmin(admin).rpc("pending_account_cleanups", { p_limit: 50 });
  if (error) throw new Error(`could not list account cleanups: ${error.message}`);
  return z.array(cleanupRow).parse(data);
}

export async function clearCleanups(admin: Admin, logIds: readonly string[]): Promise<void> {
  if (logIds.length === 0) return;
  const { error } = await untypedAdmin(admin).from("customer_privacy_log").update({ unlinked_profile_id: null }).in("id", [...logIds]);
  if (error) throw new Error(`could not clear the cleanup: ${error.message}`);
}

export async function isOrphaned(admin: Admin, profileId: string): Promise<boolean> {
  const { data, error } = await untypedAdmin(admin).rpc("customer_account_orphaned", { p_profile: profileId });
  if (error) throw new Error(`could not check the account: ${error.message}`);
  return data === true;
}

export async function rpcEraseOwn(admin: Admin, profileId: string) {
  return untypedAdmin(admin).rpc("erase_own_customer_data", { p_profile: profileId });
}

export async function removeAuthUser(admin: Admin, userId: string): Promise<void> {
  // the profile photo is named after the account, so it goes first; a missing file is fine
  const { error: photoError } = await admin.storage.from("customer-account-photos").remove([`${userId}/photo`]);
  if (photoError) throw new Error(`could not delete the account photo: ${photoError.message}`);
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) throw new Error(`could not delete the account: ${error.status ?? "failed"}`);
}
