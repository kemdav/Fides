"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { drainMailQuietly } from "@/features/notifications/service";
import type { z } from "zod";
import {
  cancelCustomerAppointment,
  rescheduleCustomerAppointment,
} from "@/features/customer-appointments/service";
import type { CustomerAppointmentMutationResultDto } from "@/lib/booking/dtos";
import { fail, fieldErrorsFrom, ok, type ActionResult } from "@/lib/result";
import { createClient } from "@/lib/supabase/server";
import {
  customerCancelAppointmentInputSchema,
  customerRescheduleAppointmentInputSchema,
} from "@/lib/validations/booking";

function revalidateCustomerPaths(slug: string | null) {
  if (!slug) return;
  revalidatePath(`/${slug}/customer/dashboard`);
  revalidatePath(`/${slug}/customer/bookings`);
  revalidatePath(`/${slug}/dashboard`);
  revalidatePath(`/${slug}/dashboard/appointments`);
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

  after(drainMailQuietly);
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

  after(drainMailQuietly);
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
