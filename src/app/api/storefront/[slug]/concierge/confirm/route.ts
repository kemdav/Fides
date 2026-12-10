import { revalidatePath } from "next/cache";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  conciergeConfirmBookingInputSchema,
  confirmConciergeBooking,
  errorCodeToHttpStatus,
} from "@/features/concierge";
import { deliverSoon } from "@/features/user-notifications/delivery";
import { logError } from "@/lib/log";
import { limitByClient, MINUTES } from "@/lib/rate-limit";
import { fail, fieldErrorsFrom } from "@/lib/result";

/**
 * POST /api/storefront/[slug]/concierge/confirm
 *
 * Public endpoint — explicitly confirms a concierge booking draft from the
 * Booking Confirmation Modal and persists the appointment via the shared booking RPC.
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
  const parsed = conciergeConfirmBookingInputSchema.safeParse(candidate);
  if (!parsed.success) {
    return NextResponse.json(
      fail("VALIDATION", "Please check your booking details and try again.", fieldErrorsFrom(parsed.error.issues)),
      { status: 422 }
    );
  }

  if (await limitByClient("concierge-confirm", { limit: 15, windowMs: MINUTES }, parsed.data.slug)) {
    return NextResponse.json(
      fail("RATE_LIMITED", "Too many booking attempts. Please wait a moment and try again."),
      { status: 429 }
    );
  }

  try {
    const result = await confirmConciergeBooking(parsed.data);
    if (!result.ok) {
      return NextResponse.json(result, { status: errorCodeToHttpStatus(result.code) });
    }
    deliverSoon();
    const slug = parsed.data.slug;
    revalidatePath(`/${slug}/book`);
    revalidatePath(`/${slug}/dashboard`);
    revalidatePath(`/${slug}/dashboard/appointments`);
    revalidatePath(`/${slug}/customer/bookings`);
    revalidatePath(`/${slug}/customer/appointments`);
    return NextResponse.json(result, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    logError("api.concierge-confirm", error);
    return NextResponse.json(
      fail("INTERNAL", "Unable to complete your booking right now. Please try again."),
      { status: 500 }
    );
  }
}
