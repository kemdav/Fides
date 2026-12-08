import { NextResponse } from "next/server";
import { checkInSyncSchema } from "@/features/check-in/schema";
import { syncCheckIns } from "@/features/check-in/service";
import { logError } from "@/lib/log";
import { limitByClient, MINUTES } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request): Promise<NextResponse> {
  if (await limitByClient("check-in-sync", { limit: 20, windowMs: MINUTES })) {
    return NextResponse.json({ error: "Too many requests. Please wait a moment." }, { status: 429 });
  }

  const raw: unknown = await request.json().catch(() => null);
  const parsed = checkInSyncSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid check-in queue." }, { status: 400 });
  }

  try {
    const client = await createClient();
    const { data: { user } } = await client.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    return NextResponse.json({ results: await syncCheckIns(client, parsed.data.entries) });
  } catch (error) {
    // the device keeps its queue and tries again
    logError("api.check-in-sync", error);
    return NextResponse.json({ error: "Check-ins could not be synced. They will be retried." }, { status: 500 });
  }
}
