"use server";

import { revalidatePath } from "next/cache";
import type { z } from "zod";
import type { CustomerAppointmentReviewDto } from "@/features/customer-appointments/mappers";
import {
  customerCancelAppointmentInputSchema,
  customerRescheduleAppointmentInputSchema,
  getCustomerRescheduleSlotsInputSchema,
  submitCustomerReviewInputSchema,
} from "@/features/customer-appointments/schema";
import { deliverSoon } from "@/features/user-notifications/delivery";
import {
  cancelCustomerAppointment,
  getCustomerRescheduleSlots,
  rescheduleCustomerAppointment,
  submitCustomerReview,
} from "@/features/customer-appointments/service";
import type { CustomerAppointmentMutationResultDto } from "@/lib/booking/dtos";
import { fail, fieldErrorsFrom, ok, type ActionResult } from "@/lib/result";
import { createClient } from "@/lib/supabase/server";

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

  const result = await cancelCustomerAppointment(supabase, user.id, parsed.data);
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

  const result = await rescheduleCustomerAppointment(supabase, user.id, parsed.data);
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
