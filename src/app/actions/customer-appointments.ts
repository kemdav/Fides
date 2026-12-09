"use server";

import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { readOpenTimes, resolveBookingTarget } from "@/features/customer-appointments/bookings";
import type { OpenTimes, ResolvedTarget } from "@/features/customer-appointments/bookings";
import type { CustomerAppointmentReviewDto } from "@/features/customer-appointments/mappers";
import {
  bookingTargetSchema,
  customerCancelAppointmentInputSchema,
  customerRescheduleAppointmentInputSchema,
  getCustomerRescheduleSlotsInputSchema,
  newTimeSchema,
  submitCustomerReviewInputSchema,
  type BookingTarget,
  type NewTime,
} from "@/features/customer-appointments/schema";
import {
  cancelCustomerAppointment,
  getCustomerRescheduleSlots,
  rescheduleCustomerAppointment,
  submitCustomerReview,
} from "@/features/customer-appointments/service";
import { deliverSoon } from "@/features/user-notifications/delivery";
import type { CustomerAppointmentMutationResultDto } from "@/lib/booking/dtos";
import { logError } from "@/lib/log";
import { limitByClient, MINUTES } from "@/lib/rate-limit";
import { fail, fieldErrorsFrom, ok } from "@/lib/result";
import type { ActionResult } from "@/lib/result";
import { createClient } from "@/lib/supabase/server";

async function resolve(raw: unknown, limit: { name: string; limit: number }): Promise<ActionResult<ResolvedTarget>> {
  const parsed = bookingTargetSchema.safeParse(raw);
  if (!parsed.success) return fail("VALIDATION", "That booking could not be read. Reload the page and try again.");
  if (await limitByClient(limit.name, { limit: limit.limit, windowMs: MINUTES }, parsed.data.slug)) {
    return fail("RATE_LIMITED", "Too many requests. Please wait a moment and try again.");
  }
  try {
    return await resolveBookingTarget(parsed.data);
  } catch (error) {
    logError("booking.target", error);
    return fail("INTERNAL", "Unable to open this booking right now. Please try again.");
  }
}

function refresh(slug: string): void {
  deliverSoon();
  revalidatePath(`/${slug}/customer`, "layout");
  revalidatePath(`/${slug}/dashboard`);
  revalidatePath(`/${slug}/dashboard/appointments`);
}

export async function openTimesAction(target: BookingTarget): Promise<ActionResult<OpenTimes>> {
  const found = await resolve(target, { name: "booking-open-times", limit: 30 });
  return found.ok ? readOpenTimes(found.value) : found;
}

export async function cancelBookingAction(target: BookingTarget): Promise<ActionResult> {
  const found = await resolve(target, { name: "booking-change", limit: 10 });
  if (!found.ok) return found;
  const { tenant, appointmentId, owner } = found.value;

  const result = await cancelCustomerAppointment(owner, { tenantId: tenant.id, appointmentId });
  if (!result.ok) return result;
  refresh(tenant.slug);
  return ok(undefined, "Appointment cancelled.");
}

export async function rescheduleBookingAction(target: BookingTarget, time: NewTime): Promise<ActionResult> {
  const parsed = newTimeSchema.safeParse(time);
  if (!parsed.success) return fail("VALIDATION", "Choose a new date and time.");
  const found = await resolve(target, { name: "booking-change", limit: 10 });
  if (!found.ok) return found;
  const { tenant, appointmentId, owner } = found.value;

  const result = await rescheduleCustomerAppointment(owner, { tenantId: tenant.id, appointmentId, ...parsed.data });
  if (!result.ok) return result;
  refresh(tenant.slug);
  return ok(undefined, "Appointment moved.");
}

function revalidateCustomerPaths(slug: string | null): void {
  deliverSoon();
  if (!slug) return;
  revalidatePath(`/${slug}/customer/appointments`);
  revalidatePath(`/${slug}/customer/dashboard`);
  revalidatePath(`/${slug}/customer/bookings`);
  revalidatePath(`/${slug}/dashboard`);
  revalidatePath(`/${slug}/dashboard/appointments`);
}

export async function getCustomerRescheduleSlotsAction(
  rawInput: z.input<typeof getCustomerRescheduleSlotsInputSchema>
): Promise<ActionResult<{ slots: Array<{ startsAt: string; label: string }> }>> {
  const parsed = getCustomerRescheduleSlotsInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return fail(
      "VALIDATION",
      parsed.error.issues[0]?.message ?? "Invalid availability request.",
      fieldErrorsFrom(parsed.error.issues)
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return fail("UNAUTHENTICATED", "Sign in to manage your bookings.");
  }

  return getCustomerRescheduleSlots(supabase, user.id, parsed.data);
}

export async function cancelCustomerAppointmentAction(
  rawInput: z.input<typeof customerCancelAppointmentInputSchema>
): Promise<ActionResult<CustomerAppointmentMutationResultDto>> {
  const parsed = customerCancelAppointmentInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return fail(
      "VALIDATION",
      parsed.error.issues[0]?.message ?? "Invalid cancellation request.",
      fieldErrorsFrom(parsed.error.issues)
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return fail("UNAUTHENTICATED", "Sign in to manage your bookings.");
  }

  const result = await cancelCustomerAppointment({ kind: "account", userId: user.id, supabase }, parsed.data);
  if (!result.ok) return result;

  revalidateCustomerPaths(result.value.tenantSlug);
  return ok(
    {
      appointmentId: result.value.appointmentId,
      status: result.value.status,
    },
    "Appointment cancelled."
  );
}

export async function rescheduleCustomerAppointmentAction(
  rawInput: z.input<typeof customerRescheduleAppointmentInputSchema>
): Promise<ActionResult<CustomerAppointmentMutationResultDto>> {
  const parsed = customerRescheduleAppointmentInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return fail(
      "VALIDATION",
      parsed.error.issues[0]?.message ?? "Invalid reschedule request.",
      fieldErrorsFrom(parsed.error.issues)
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return fail("UNAUTHENTICATED", "Sign in to manage your bookings.");
  }

  const result = await rescheduleCustomerAppointment({ kind: "account", userId: user.id, supabase }, parsed.data);
  if (!result.ok) return result;

  revalidateCustomerPaths(result.value.tenantSlug);
  return ok(
    {
      appointmentId: result.value.appointmentId,
      status: result.value.status,
      startsAt: result.value.startsAt,
      endsAt: result.value.endsAt,
    },
    "Appointment rescheduled."
  );
}

export async function submitCustomerReviewAction(
  rawInput: z.input<typeof submitCustomerReviewInputSchema>
): Promise<ActionResult<CustomerAppointmentReviewDto>> {
  const parsed = submitCustomerReviewInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return fail(
      "VALIDATION",
      parsed.error.issues[0]?.message ?? "Invalid review submission.",
      fieldErrorsFrom(parsed.error.issues)
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return fail("UNAUTHENTICATED", "Sign in to leave a review.");
  }

  const result = await submitCustomerReview(supabase, user.id, parsed.data);
  if (!result.ok) return result;

  revalidateCustomerPaths(result.value.tenantSlug);
  return ok(
    {
      id: result.value.id,
      appointmentId: result.value.appointmentId,
      rating: result.value.rating,
      comment: result.value.comment,
      status: result.value.status,
      createdAt: result.value.createdAt,
    },
    "Review submitted."
  );
}
