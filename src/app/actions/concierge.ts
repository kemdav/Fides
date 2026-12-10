"use server";

import { revalidatePath } from "next/cache";
import {
  conciergeChatInputSchema,
  conciergeConfirmBookingInputSchema,
  conciergeContextInputSchema,
  conciergePreviewBookingInputSchema,
  confirmConciergeBooking,
  getConciergeContext,
  handleConciergeChatTurn,
  previewConciergeBooking,
  type ConciergeBookingConfirmationView,
  type ConciergeBookingPreviewView,
  type ConciergeContextView,
  type ConciergeTurnResultView,
} from "@/features/concierge";
import { deliverSoon } from "@/features/user-notifications/delivery";
import { limitByClient, MINUTES } from "@/lib/rate-limit";
import { fail, fieldErrorsFrom, type ActionResult } from "@/lib/result";
import { safely } from "@/lib/safe-action";

/** Public storefront action: loads published concierge context and catalog for one tenant. */
export async function loadConciergeContextAction(
  rawInput: unknown
): Promise<ActionResult<ConciergeContextView>> {
  const parsed = conciergeContextInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return fail(
      "VALIDATION",
      "A valid business address is required.",
      fieldErrorsFrom(parsed.error.issues)
    );
  }

  if (await limitByClient("concierge-context", { limit: 60, windowMs: MINUTES }, parsed.data.slug)) {
    return fail("RATE_LIMITED", "Too many requests. Please wait a moment and try again.");
  }

  return safely(
    "concierge.context",
    fail("INTERNAL", "Unable to load the AI concierge right now."),
    () => getConciergeContext(parsed.data)
  );
}

/** Public storefront action: processes one AI concierge chat turn without creating a booking. */
export async function sendConciergeMessageAction(
  rawInput: unknown
): Promise<ActionResult<ConciergeTurnResultView>> {
  const parsed = conciergeChatInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return fail(
      "VALIDATION",
      "Please enter a valid message or choose an option.",
      fieldErrorsFrom(parsed.error.issues)
    );
  }

  if (await limitByClient("concierge-chat", { limit: 30, windowMs: MINUTES }, parsed.data.slug)) {
    return fail("RATE_LIMITED", "Too many messages right now. Please wait a moment and try again.");
  }

  return safely(
    "concierge.chat",
    fail("INTERNAL", "The concierge could not reply right now. Please try again."),
    () => handleConciergeChatTurn(parsed.data)
  );
}

/** Public storefront action: validates real-time slot availability for the Booking Confirmation Modal. */
export async function previewConciergeBookingAction(
  rawInput: unknown
): Promise<ActionResult<ConciergeBookingPreviewView>> {
  const parsed = conciergePreviewBookingInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return fail(
      "VALIDATION",
      "Please review the selected service and appointment time.",
      fieldErrorsFrom(parsed.error.issues)
    );
  }

  if (await limitByClient("concierge-preview", { limit: 60, windowMs: MINUTES }, parsed.data.slug)) {
    return fail("RATE_LIMITED", "Too many availability checks. Please wait a moment and try again.");
  }

  return safely(
    "concierge.preview",
    fail("INTERNAL", "Unable to verify appointment availability right now."),
    () => previewConciergeBooking(parsed.data)
  );
}

/** Public storefront action: explicitly confirms and creates an appointment from the Booking Confirmation Modal. */
export async function confirmConciergeBookingAction(
  rawInput: unknown
): Promise<ActionResult<ConciergeBookingConfirmationView>> {
  const parsed = conciergeConfirmBookingInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return fail(
      "VALIDATION",
      "Please check your booking details and try again.",
      fieldErrorsFrom(parsed.error.issues)
    );
  }

  if (await limitByClient("concierge-confirm", { limit: 15, windowMs: MINUTES }, parsed.data.slug)) {
    return fail("RATE_LIMITED", "Too many booking attempts. Please wait a moment and try again.");
  }

  return safely(
    "concierge.confirm",
    fail("INTERNAL", "Unable to complete your booking right now. Please try again."),
    async () => {
      const result = await confirmConciergeBooking(parsed.data);
      if (result.ok) {
        deliverSoon();
        const slug = parsed.data.slug;
        revalidatePath(`/${slug}/book`);
        revalidatePath(`/${slug}/dashboard`);
        revalidatePath(`/${slug}/dashboard/appointments`);
        revalidatePath(`/${slug}/customer/bookings`);
        revalidatePath(`/${slug}/customer/appointments`);
      }
      return result;
    }
  );
}
