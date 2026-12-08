"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { limitByClient, MINUTES } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { drainMailQuietly } from "@/features/notifications/service";
import type { ActionResult, PublicBookingResultDto } from "@/lib/booking/dtos";
import { customerNotificationReadSchema, markCustomerDashboardNotificationsRead } from "@/features/customer-dashboard";
import { fail as dashboardFail, type ActionResult as DashboardActionResult } from "@/lib/result";
import { logError } from "@/lib/log";
import type { z } from "zod";
import {
  createCustomerBooking,
  getCustomerBookingOptions,
  customerBookingOptionsSchema,
  customerBookingSubmissionSchema,
} from "@/features/customer-booking";
import type { CustomerBookingOptions } from "@/features/customer-booking";

function fieldErrors(error: z.ZodError): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  for (const [key, messages] of Object.entries(error.flatten().fieldErrors)) {
    if (Array.isArray(messages) && messages.length > 0) result[key] = messages;
  }
  return result;
}

function fail<T>(
  code: Extract<ActionResult<T>, { ok: false }>["error"]["code"],
  message: string,
  errors?: Record<string, string[]>
): ActionResult<T> {
  return { ok: false, error: { code, message, ...(errors ? { fieldErrors: errors } : {}) } };
}

async function currentCustomer(): Promise<
  | { ok: true; userId: string; fallbackName: string; fallbackEmail: string }
  | { ok: false; result: ActionResult<never> }
> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error) {
    return { ok: false, result: fail("INTERNAL_ERROR", "Unable to verify your customer account.") };
  }
  if (!data.user) {
    return { ok: false, result: fail("UNAVAILABLE", "Sign in to book an appointment.") };
  }

  const metadataName = data.user.user_metadata.full_name;
  return {
    ok: true,
    userId: data.user.id,
    fallbackName: typeof metadataName === "string" ? metadataName.trim() : "",
    fallbackEmail: data.user.email?.trim() ?? "",
  };
}

export async function getCustomerBookingOptionsAction(
  rawInput: unknown
): Promise<ActionResult<CustomerBookingOptions>> {
  const parsed = customerBookingOptionsSchema.safeParse(rawInput);
  if (!parsed.success) {
    return fail("VALIDATION_ERROR", "Choose a valid business and branch.", fieldErrors(parsed.error));
  }
  if (await limitByClient("customer-booking-options", { limit: 60, windowMs: MINUTES }, parsed.data.slug)) {
    return fail("RATE_LIMITED", "Too many booking requests. Please wait a moment and try again.");
  }

  const customer = await currentCustomer();
  if (!customer.ok) return customer.result;
  return getCustomerBookingOptions({ ...parsed.data, ...customer });
}

export async function submitCustomerBookingAction(
  rawInput: unknown
): Promise<ActionResult<PublicBookingResultDto>> {
  const parsed = customerBookingSubmissionSchema.safeParse(rawInput);
  if (!parsed.success) {
    return fail("VALIDATION_ERROR", "Please complete the booking details.", fieldErrors(parsed.error));
  }

  const customer = await currentCustomer();
  if (!customer.ok) return customer.result;

  const result = await createCustomerBooking({ ...parsed.data, ...customer });
  if (result.ok) {
    after(drainMailQuietly);
    revalidatePath(`/${parsed.data.slug}/customer`, "layout");
    revalidatePath(`/${parsed.data.slug}/customer/bookings`);
    revalidatePath(`/${parsed.data.slug}/customer/appointments`);
  }
  return result;
}

export async function markCustomerNotificationsReadAction(
  rawInput: unknown,
): Promise<DashboardActionResult> {
  const parsed = customerNotificationReadSchema.safeParse(rawInput);
  if (!parsed.success) return dashboardFail("VALIDATION", "Invalid notification request.");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (!data.user && (!error || error.name === "AuthSessionMissingError" || error.status === 401)) {
    return dashboardFail("UNAUTHENTICATED", "Sign in to manage your notifications.");
  }
  if (error) {
    logError("customer-notifications.authenticate", error);
    return dashboardFail("INTERNAL", "Unable to verify your customer account.");
  }
  if (!data.user) return dashboardFail("UNAUTHENTICATED", "Sign in to manage your notifications.");

  const result = await markCustomerDashboardNotificationsRead(
    supabase,
    parsed.data.slug,
    data.user.id,
    parsed.data.notificationIds,
  );
  if (result.ok) revalidatePath(`/${parsed.data.slug}/customer`, "layout");
  return result;
}
