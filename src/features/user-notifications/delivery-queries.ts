import "server-only";
import { z } from "zod";
import type { AdminClient } from "@/lib/supabase/admin";
import { delivery } from "./delivery-model";
import type { Delivery } from "./delivery-model";

/** takes what is due. the database holds each one back from other senders */
export async function claimDeliveries(admin: AdminClient, limit: number): Promise<Delivery[]> {
  const { data, error } = await admin.rpc("claim_notification_deliveries", { p_limit: limit });
  if (error) throw new Error(`claim_notification_deliveries: ${error.code ?? "failed"}`);
  return z.array(delivery).parse(data ?? []);
}

export async function markDelivered(admin: AdminClient, id: string): Promise<void> {
  const { error } = await admin.from("notification_outbox").update({ status: "sent", sent_at: new Date().toISOString(), last_error: null }).eq("id", id);
  if (error) throw new Error(`notification_outbox: ${error.code ?? "failed"}`);
}

/** keeps it for another try, or gives up on it */
export async function markUndelivered(admin: AdminClient, id: string, reason: string, giveUp: boolean): Promise<void> {
  const { error } = await admin.from("notification_outbox").update({ last_error: reason, ...(giveUp ? { status: "failed" } : {}) }).eq("id", id);
  if (error) throw new Error(`notification_outbox: ${error.code ?? "failed"}`);
}
