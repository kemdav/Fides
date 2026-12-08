import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { drainMail } from "@/features/notifications/service";
import { drainDeliveries } from "@/features/user-notifications/delivery";
import { getServerEnv } from "@/lib/env";
import { logError } from "@/lib/log";
import { limitByClient, MINUTES } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

function sameSecret(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Sends the billing mail and the notification email and texts that are due. A scheduler calls it every few minutes with `Authorization: Bearer <CRON_SECRET>`. */
export async function GET(request: Request): Promise<NextResponse> {
  const secret = getServerEnv().CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "Not available." }, { status: 404 });
  if (await limitByClient("cron-mail", { limit: 30, windowMs: 5 * MINUTES })) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }
  const bearer = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!sameSecret(bearer, secret)) return NextResponse.json({ error: "Not allowed." }, { status: 401 });

  try {
    const mail = await drainMail();
    return NextResponse.json({ ...mail, notifications: await drainDeliveries() });
  } catch (error) {
    logError("cron.mail", error);
    return NextResponse.json({ error: "The mail run failed." }, { status: 500 });
  }
}
