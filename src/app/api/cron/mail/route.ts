import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { finishAccountCleanups, syncErasureLedger } from "@/features/customer-privacy/service";
import { drainMail } from "@/features/notifications/service";
import { recheckCustomDomains } from "@/features/tenant-hosts/service";
import { drainDeliveries } from "@/features/user-notifications/delivery";
import { removeAbandonedUploads } from "@/lib/applications/staged-documents";
import { getServerEnv } from "@/lib/env";
import { logError } from "@/lib/log";
import { limitByClient, MINUTES } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

function sameSecret(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Sends the billing mail and notification email that are due, deletes abandoned uploads, rechecks verified custom domains, copies new customer erasures to the privacy ledger and removes sign-in accounts that a customer erasure left without a business. A scheduler calls it every few minutes with `Authorization: Bearer <CRON_SECRET>`. */
export async function GET(request: Request): Promise<NextResponse> {
  const secret = getServerEnv().CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "Not available." }, { status: 404 });
  if (await limitByClient("cron-mail", { limit: 30, windowMs: 5 * MINUTES })) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }
  const bearer = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!sameSecret(bearer, secret)) return NextResponse.json({ error: "Not allowed." }, { status: 401 });

  // on its own, so a failed cleanup never holds back the mail
  const abandonedUploads = await removeAbandonedUploads().catch((error: unknown) => {
    logError("cron.uploads", error);
    return null;
  });

  const domains = await recheckCustomDomains().catch((error: unknown) => {
    logError("cron.domains", error);
    return null;
  });

  // also on their own: privacy housekeeping never holds back the mail
  const erasuresLedgered = await syncErasureLedger().catch((error: unknown) => {
    logError("cron.ledger", error);
    return null;
  });
  const accountsRemoved = await finishAccountCleanups().catch((error: unknown) => {
    logError("cron.accounts", error);
    return null;
  });

  try {
    const mail = await drainMail();
    return NextResponse.json({ ...mail, notifications: await drainDeliveries(), abandonedUploads, domains, erasuresLedgered, accountsRemoved });
  } catch (error) {
    logError("cron.mail", error);
    return NextResponse.json({ error: "The mail run failed." }, { status: 500 });
  }
}
