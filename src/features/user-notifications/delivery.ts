// sends the email copies of notifications. it reads other people's addresses, so it uses the service role
import "server-only";
import { after } from "next/server";
import { logError } from "@/lib/log";
import { isMailConfigured } from "@/lib/mail/mailer";
import { sendNotificationEmail } from "@/lib/mail/notification-email";
import { createAdminClient } from "@/lib/supabase/admin";
import { DRAIN_LIMIT, MAX_ATTEMPTS, wordsFor, workspacePath } from "./delivery-model";
import { claimDeliveries, markDelivered, markUndelivered } from "./delivery-queries";

export type DeliveryResult = { sent: number; retrying: number; gaveUp: number; skipped: boolean };

/** sends what is due. a failure waits and tries again, then is given up on */
export async function drainDeliveries(limit: number = DRAIN_LIMIT): Promise<DeliveryResult> {
  const result: DeliveryResult = { sent: 0, retrying: 0, gaveUp: 0, skipped: false };
  if (!isMailConfigured()) return { ...result, skipped: true };

  const admin = createAdminClient();
  for (const row of await claimDeliveries(admin, limit)) {
    if (!row.destination) {
      await markUndelivered(admin, row.id, "no address", true);
      result.gaveUp += 1;
      continue;
    }
    try {
      await sendNotificationEmail({ to: row.destination, name: row.recipient_name, businessName: row.business_name, path: workspacePath(row), ...wordsFor(row) });
      await markDelivered(admin, row.id);
      result.sent += 1;
    } catch (error) {
      const giveUp = row.attempts >= MAX_ATTEMPTS;
      logError("notifications.deliver", error);
      // a mail server's message can quote the address, so it is not kept
      await markUndelivered(admin, row.id, "send failed", giveUp).catch((markError) => logError("notifications.mark", markError));
      if (giveUp) result.gaveUp += 1;
      else result.retrying += 1;
    }
  }
  return result;
}

async function drainQuietly(): Promise<void> {
  try {
    await drainDeliveries();
  } catch (error) {
    logError("notifications.drain", error);
  }
}

/** sends after the response, so nobody waits on a mail server. the scheduled run catches anything missed */
export function deliverSoon(): void {
  after(drainQuietly);
}
