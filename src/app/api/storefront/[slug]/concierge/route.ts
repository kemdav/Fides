import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  conciergeContextInputSchema,
  errorCodeToHttpStatus,
  getConciergeContext,
} from "@/features/concierge";
import { logError } from "@/lib/log";
import { limitByClient, MINUTES } from "@/lib/rate-limit";
import { fail, fieldErrorsFrom } from "@/lib/result";

/**
 * GET /api/storefront/[slug]/concierge
 *
 * Public endpoint — returns published tenant concierge settings, bookable services,
 * greeting, and signed-in contact prefill (when a customer session is present).
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
): Promise<NextResponse> {
  const rawSlug = (await params).slug;
  const branchId = request.nextUrl.searchParams.get("branchId") ?? undefined;
  const parsed = conciergeContextInputSchema.safeParse({ slug: rawSlug, branchId });
  if (!parsed.success) {
    return NextResponse.json(
      fail("VALIDATION", "A valid business address is required.", fieldErrorsFrom(parsed.error.issues)),
      { status: 422 }
    );
  }

  if (await limitByClient("concierge-context", { limit: 60, windowMs: MINUTES }, parsed.data.slug)) {
    return NextResponse.json(
      fail("RATE_LIMITED", "Too many requests. Please wait a moment and try again."),
      { status: 429 }
    );
  }

  try {
    const result = await getConciergeContext(parsed.data);
    if (!result.ok) {
      return NextResponse.json(result, { status: errorCodeToHttpStatus(result.code) });
    }
    return NextResponse.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    logError("api.concierge-context", error);
    return NextResponse.json(
      fail("INTERNAL", "Unable to load the AI concierge right now."),
      { status: 500 }
    );
  }
}
