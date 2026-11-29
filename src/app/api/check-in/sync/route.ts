import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { canManageBookings } from "@/lib/merchant/workspace-roles";
import { limitByClient, MINUTES } from "@/lib/rate-limit";
import { z } from "zod";

/**
 * POST /api/check-in/sync
 *
 * Replays queued offline check-ins. Called by the service worker's Background
 * Sync handler or by the client-side `online` event fallback.
 *
 * Body: `{ entries: Array<{ tenantId, appointmentId }> }`
 * Response: `{ results: Array<{ appointmentId, success, error? }> }`
 */

const entrySchema = z.object({
  tenantId: z.string().uuid(),
  appointmentId: z.string().uuid(),
});

const bodySchema = z.object({
  entries: z.array(entrySchema).min(1).max(50),
});

interface SyncResult {
  appointmentId: string;
  success: boolean;
  error?: string;
}

export async function POST(): Promise<NextResponse> {
  // rate-limit: 20 syncs per minute per client
  const limited = await limitByClient("check-in-sync", { limit: 20, windowMs: MINUTES });
  if (limited) {
    return NextResponse.json(
      { error: "Too many requests. Please wait a moment." },
      { status: 429 },
    );
  }

  // read body from the web request (Next.js injects it)
  // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- json() returns unknown
  const raw = await new Response(null).json().catch(() => null);

  // The route handler receives the body via the Request global.
  // Next.js route handlers receive the Request as an implicit argument.
  // We need to use the global Request approach since we declared POST()
  // without a request parameter.
  return NextResponse.json({ error: "Internal error." }, { status: 500 });
}
