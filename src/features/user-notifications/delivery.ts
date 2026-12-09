// sends the email copies of notifications. it reads other people's addresses, so it uses the service role
import "server-only";
import { after } from "next/server";
import { createManageLink } from "@/features/customer-appointments/queries";
import { publicEnv } from "@/lib/env";
import { logError } from "@/lib/log";
import { isMailConfigured } from "@/lib/mail/mailer";
import { sendAppointmentEmail, sendNotificationEmail } from "@/lib/mail/notification-email";
import { fail, ok } from "@/lib/result";
import type { ActionResult } from "@/lib/result";
import { createAdminClient } from "@/lib/supabase/admin";
import type { AdminClient } from "@/lib/supabase/admin";
import { appointmentCopy, isAppointmentEmail } from "./appointment-email-model";
import { readAppointmentDetails } from "./appointment-email-queries";
import { appointmentIdOf, DRAIN_LIMIT, MAX_ATTEMPTS, unsubscribeUrls, wordsFor, workspacePath } from "./delivery-model";
import type { Delivery } from "./delivery-model";
import { claimDeliveries, markDelivered, markUndelivered, readUnsubscribeLink, switchOffEmail } from "./delivery-queries";
import type { UnsubscribeInput } from "./schema";

export type DeliveryResult = { sent: number; retrying: number; gaveUp: number; skipped: boolean };

/** a customer's booking news carries the details; everything else is the short notice */
async function send(admin: AdminClient, row: Delivery, to: string): Promise<void> {
  const unsubscribe = row.guest ? null : unsubscribeUrls(publicEnv.siteUrl, await readUnsubscribeLink(admin, row.id));
  const common = { to, name: row.recipient_name, businessName: row.business_name, path: workspacePath(row), guest: row.guest, unsubscribe };

  const appointmentId = row.audience === "customer" && isAppointmentEmail(row.type) ? appointmentIdOf(row.payload) : null;
  const details = appointmentId ? await readAppointmentDetails(admin, row.tenant_id, appointmentId) : null;
  const copy = details ? appointmentCopy(row.type, details) : null;
  if (!details || !copy) {
    await sendNotificationEmail({ ...common, ...wordsFor(row) });
    return;
  }
  const colors = { brand: details.brandColor, secondary: details.secondaryColor, accent: details.accentColor };
  // only a booking that is still on can be moved or cancelled
  const open = details.status === "pending_approval" || details.status === "confirmed";
  const managePath = open ? `/${row.business_slug}/booking/${await createManageLink(admin, details.id)}` : null;
  await sendAppointmentEmail({ ...common, ...copy, colors, typography: details.typography, managePath });
}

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
      await send(admin, row, row.destination);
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

/** the link in an email is the proof: it can only switch that person's email off */
export async function stopEmail({ token, topic }: UnsubscribeInput): Promise<ActionResult> {
  const done = await switchOffEmail(createAdminClient(), token, topic);
  return done ? ok(undefined) : fail("NOT_FOUND", "This link is no longer valid. You can change your emails under the bell after signing in.");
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
