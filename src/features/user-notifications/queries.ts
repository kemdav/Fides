import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import type { NotificationRow } from "./model";
import type { Audience } from "./schema";

type Db = SupabaseClient<Database>;
type Failure = { code?: string; message: string };

/** one person's inbox in one business. row security enforces the same */
export type Inbox = { tenantId: string; userId: string; audience: Audience };

function fail(scope: string, error: Failure): never {
  throw new Error(`${scope}: ${error.code ?? "failed"}`);
}

export async function readUserId(db: Db): Promise<string | null> {
  const { data } = await db.auth.getUser();
  return data.user?.id ?? null;
}

export async function readTenantId(db: Db, slug: string): Promise<string | null> {
  const { data, error } = await db.from("tenants").select("id").eq("slug", slug).maybeSingle();
  if (error) fail("notifications.tenant", error);
  return data?.id ?? null;
}

export async function listRows(db: Db, inbox: Inbox, limit: number): Promise<NotificationRow[]> {
  const { data, error } = await db
    .from("notifications")
    .select("id, type, payload, read_at, created_at")
    .eq("tenant_id", inbox.tenantId)
    .eq("recipient_id", inbox.userId)
    .eq("audience", inbox.audience)
    .eq("channel", "in_app")
    .order("created_at", { ascending: false })
    .order("id")
    .limit(limit);
  if (error) fail("notifications.list", error);
  return data;
}

export async function countUnread(db: Db, inbox: Inbox): Promise<number> {
  const { count, error } = await db
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", inbox.tenantId)
    .eq("recipient_id", inbox.userId)
    .eq("audience", inbox.audience)
    .eq("channel", "in_app")
    .is("read_at", null);
  if (error) fail("notifications.count", error);
  return count ?? 0;
}

/** marks one notification, or every unread one when no id is given */
export async function setRead(db: Db, inbox: Inbox, id: string | null): Promise<void> {
  let change = db
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("tenant_id", inbox.tenantId)
    .eq("recipient_id", inbox.userId)
    .eq("audience", inbox.audience)
    .is("read_at", null);
  if (id) change = change.eq("id", id);
  const { error } = await change;
  if (error) fail("notifications.read", error);
}

export async function readInquiryRow(db: Db, tenantId: string, id: string) {
  // the generated types predate this table
  const { data, error } = await (db as SupabaseClient)
    .from("inquiries")
    .select("name, email, phone, topic, message, created_at")
    .eq("tenant_id", tenantId)
    .eq("id", id)
    .maybeSingle<{ name: string; email: string; phone: string | null; topic: string; message: string; created_at: string }>();
  if (error) fail("notifications.inquiry", error);
  return data;
}
