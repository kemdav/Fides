import { NextResponse } from "next/server";
import { stopEmail } from "@/features/user-notifications/delivery";
import { unsubscribeInput } from "@/features/user-notifications/schema";
import { logError } from "@/lib/log";
import { limitByClient, MINUTES } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** a mail app's own unsubscribe button posts here (rfc 8058). mail providers send many from one address */
export async function POST(request: Request): Promise<NextResponse> {
  if (await limitByClient("unsubscribe-one-click", { limit: 120, windowMs: 10 * MINUTES })) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }
  const parsed = unsubscribeInput.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return NextResponse.json({ error: "This link is not valid." }, { status: 400 });

  try {
    const result = await stopEmail(parsed.data);
    return result.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: result.error }, { status: 404 });
  } catch (error) {
    logError("notifications.unsubscribe", error);
    return NextResponse.json({ error: "That could not be saved." }, { status: 500 });
  }
}

/** opening the address only shows the page: link scanners must not unsubscribe anyone */
export function GET(request: Request): NextResponse {
  const url = new URL(request.url);
  return NextResponse.redirect(new URL(`/unsubscribe${url.search}`, url), 303);
}
