import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { AdminClient } from "@/lib/supabase/admin";
import { outboxRow, type OutboxRow, type QueuedMail } from "./model";

// the generated types lack the outbox, so rows are parsed here instead
const untyped = (admin: AdminClient): SupabaseClient => admin;

/** takes the mail that is due, a few at a time. the database holds each one back from other senders */
export async function claimMail(admin: AdminClient, limit: number): Promise<OutboxRow[]> {
  const { data, error } = await untyped(admin).rpc("claim_mail", { p_limit: limit });
  if (error) throw new Error(`claim_mail: ${error.code ?? "failed"}`);
  return z.array(outboxRow).parse(data ?? []);
}

/** adds one email to the outbox. false when the same event was queued before or the owner has no address */
export async function enqueueMail(admin: AdminClient, mail: QueuedMail): Promise<boolean> {
  const { data, error } = await untyped(admin).rpc("enqueue_mail", { p_tenant_id: mail.tenantId, p_kind: mail.kind, p_key: mail.key, p_payload: mail.payload });
  if (error) throw new Error(`enqueue_mail: ${error.code ?? "failed"}`);
  return data === true;
}

export async function markSent(admin: AdminClient, id: string): Promise<void> {
  const { error } = await untyped(admin).from("mail_outbox").update({ status: "sent", sent_at: new Date().toISOString(), last_error: null }).eq("id", id);
  if (error) throw new Error(`mail_outbox: ${error.code ?? "failed"}`);
}

/** keeps the mail for another try, or gives up on it */
export async function markFailed(admin: AdminClient, id: string, reason: string, giveUp: boolean): Promise<void> {
  const { error } = await untyped(admin)
    .from("mail_outbox")
    .update({ last_error: reason.slice(0, 300), ...(giveUp ? { status: "failed" } : {}) })
    .eq("id", id);
  if (error) throw new Error(`mail_outbox: ${error.code ?? "failed"}`);
}

/** puts a line in the activity log so administrators can see an email never arrived. no address is stored */
export async function logGaveUp(admin: AdminClient, tenantId: string, label: string): Promise<void> {
  const { error } = await untyped(admin).rpc("log_billing", {
    p_tenant_id: tenantId,
    p_actor_id: null,
    p_actor_name: "System",
    p_action: "Email not delivered",
    p_before: label,
    p_after: "Gave up after repeated failures",
    p_reason: "The mail provider kept refusing it. Check the email setup, then tell the owner directly.",
  });
  if (error) throw new Error(`log_billing: ${error.code ?? "failed"}`);
}
