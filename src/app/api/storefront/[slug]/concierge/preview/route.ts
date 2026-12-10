import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  conciergePreviewBookingInputSchema,
  errorCodeToHttpStatus,
  previewConciergeBooking,
} from "@/features/concierge";
import { logError } from "@/lib/log";
import { limitByClient, MINUTES } from "@/lib/rate-limit";
import { fail, fieldErrorsFrom } from "@/lib/result";

/**
 * POST /api/storefront/[slug]/concierge/preview
 *
 * Public endpoint — checks live slot availability and returns the authoritative
 * summary for the concierge Booking Confirmation Modal.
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
  const parsed = conciergePreviewBookingInputSchema.safeParse(candidate);
  if (!parsed.success) {
    return NextResponse.json(
      fail("VALIDATION", "Please review the selected service and appointment time.", fieldErrorsFrom(parsed.error.issues)),
      { status: 422 }
    );
  }

  if (await limitByClient("concierge-preview", { limit: 60, windowMs: MINUTES }, parsed.data.slug)) {
    return NextResponse.json(
      fail("RATE_LIMITED", "Too many availability checks. Please wait a moment and try again."),
      { status: 429 }
    );
  }

  try {
    const result = await previewConciergeBooking(parsed.data);
    if (!result.ok) {
      return NextResponse.json(result, { status: errorCodeToHttpStatus(result.code) });
    }
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    logError("api.concierge-preview", error);
    return NextResponse.json(
      fail("INTERNAL", "Unable to verify appointment availability right now."),
      { status: 500 }
    );
  }
}
