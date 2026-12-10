import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  conciergeChatInputSchema,
  errorCodeToHttpStatus,
  handleConciergeChatTurn,
} from "@/features/concierge";
import { logError } from "@/lib/log";
import { limitByClient, MINUTES } from "@/lib/rate-limit";
import { fail, fieldErrorsFrom } from "@/lib/result";

/**
 * POST /api/storefront/[slug]/concierge/chat
 *
 * Public endpoint — processes one AI concierge chat turn against live tenant data
 * and availability. Never books an appointment directly.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
): Promise<NextResponse> {
  const rawSlug = (await params).slug;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      fail("VALIDATION", "Request body must be valid JSON."),
      { status: 400 }
    );
  }

  const candidate =
    body && typeof body === "object" && !Array.isArray(body)
      ? { ...body, slug: rawSlug }
      : { slug: rawSlug };
  const parsed = conciergeChatInputSchema.safeParse(candidate);
  if (!parsed.success) {
    return NextResponse.json(
      fail("VALIDATION", "Please enter a valid message or choose an option.", fieldErrorsFrom(parsed.error.issues)),
      { status: 422 }
    );
  }

  if (await limitByClient("concierge-chat", { limit: 30, windowMs: MINUTES }, parsed.data.slug)) {
    return NextResponse.json(
      fail("RATE_LIMITED", "Too many messages right now. Please wait a moment and try again."),
      { status: 429 }
    );
  }

  try {
    const result = await handleConciergeChatTurn(parsed.data);
    if (!result.ok) {
      return NextResponse.json(result, { status: errorCodeToHttpStatus(result.code) });
    }
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    logError("api.concierge-chat", error);
    return NextResponse.json(
      fail("INTERNAL", "The concierge could not reply right now. Please try again."),
      { status: 500 }
    );
  }
}
