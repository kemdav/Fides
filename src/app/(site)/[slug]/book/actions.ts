"use server";

import { deliverSoon } from "@/features/user-notifications/delivery";
import { revalidatePath } from "next/cache";
import {
  computeAvailableSlots,
  evaluateAppointmentConflict,
} from "@/lib/booking/availability";
import type {
  ActionResult,
  AvailableSlotsResultDto,
  ConflictPreviewDto,
  PublicBookingResultDto,
} from "@/lib/booking/dtos";
import {
  getBookingAvailabilityContext,
  getBookingConflictContextForTimestamp,
} from "@/lib/booking/queries";
import { limitByClient, MINUTES } from "@/lib/rate-limit";
import { submitPublicBookingData } from "@/lib/booking/submission";
import {
  createPublicBookingInputSchema,
  getAvailableSlotsInputSchema,
  previewAppointmentConflictInputSchema,
  type GetAvailableSlotsInput,
  type PreviewAppointmentConflictInput,
} from "@/lib/validations/booking";
import type { z } from "zod";

function formatFieldErrors(error: z.ZodError): Record<string, string[]> {
  const flattened = error.flatten().fieldErrors;
  const result: Record<string, string[]> = {};
  for (const [key, messages] of Object.entries(flattened)) {
    if (Array.isArray(messages) && messages.length > 0) {
      result[key] = messages;
    }
  }
  return result;
}

function fail<T>(
  code: Extract<ActionResult<T>, { ok: false }>["error"]["code"],
  message: string,
  fieldErrors?: Record<string, string[]>
): ActionResult<T> {
  return {
    ok: false,
    error: {
      code,
      message,
      ...(fieldErrors && Object.keys(fieldErrors).length > 0
        ? { fieldErrors }
        : {}),
    },
  };
}

export async function getAvailableSlots(
  rawInput: z.input<typeof getAvailableSlotsInputSchema>
): Promise<ActionResult<AvailableSlotsResultDto>> {
  const parsed = getAvailableSlotsInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return fail(
      "VALIDATION_ERROR",
      "Please check the selected service, staff, and date range.",
      formatFieldErrors(parsed.error)
    );
  }

  const input: GetAvailableSlotsInput = parsed.data;

  if (
    await limitByClient(
      "public-booking-slots",
      { limit: 60, windowMs: MINUTES },
      input.slug
    )
  ) {
    return fail(
      "RATE_LIMITED",
      "Too many availability requests. Please wait a moment and try again."
    );
  }

  try {
    const context = await getBookingAvailabilityContext({
      slug: input.slug,
      fromDate: input.fromDate,
      toDate: input.toDate,
      allowTeamPreview: true,
      branchId: input.branchId,
    });

    if (!context) {
      return fail("NOT_FOUND", "This booking portal is unavailable.");
    }

    if (input.serviceId) {
      const serviceExists = context.services.some(
        (service) => service.id === input.serviceId
      );
      if (!serviceExists) {
        return fail(
          "NOT_FOUND",
          "The selected service is no longer available for booking.",
          { serviceId: ["Service not found or inactive."] }
        );
      }
    }

    if (input.packageIds.length > 0) {
      const availablePkgIds = new Set((context.packages ?? []).map((pkg) => pkg.id));
      const missingPkg = input.packageIds.some((id) => !availablePkgIds.has(id));
      if (missingPkg) {
        return fail(
          "NOT_FOUND",
          "One or more selected packages are no longer available for booking.",
          { packageIds: ["Package not found or inactive."] }
        );
      }
    }

    if (input.staffId) {
      const staffExists = context.staff.some(
        (member) => member.id === input.staffId
      );
      if (!staffExists) {
        return fail(
          "NOT_FOUND",
          "The selected staff member is no longer available.",
          { staffId: ["Staff member not found or inactive."] }
        );
      }
    }

    const result = computeAvailableSlots(context, {
      serviceId: input.serviceId ?? null,
      extraServiceIds: input.extraServiceIds,
      packageIds: input.packageIds,
      addonIds: input.addonIds,
      staffId: input.staffId,
      fromDate: input.fromDate,
      toDate: input.toDate,
    });

    if (!result) {
      return fail(
        "UNAVAILABLE",
        "One or more selected services or add-ons are no longer available."
      );
    }

    return { ok: true, data: result };
  } catch {
    return fail(
      "INTERNAL_ERROR",
      "Unable to load available times right now. Please try again."
    );
  }
}

export async function previewAppointmentConflict(
  rawInput: z.input<typeof previewAppointmentConflictInputSchema>
): Promise<ActionResult<ConflictPreviewDto>> {
  const parsed = previewAppointmentConflictInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return fail(
      "VALIDATION_ERROR",
      "Choose a valid service, staff member, and appointment time.",
      formatFieldErrors(parsed.error)
    );
  }

  const input: PreviewAppointmentConflictInput = parsed.data;

  if (
    await limitByClient(
      "public-booking-conflict",
      { limit: 60, windowMs: MINUTES },
      input.slug
    )
  ) {
    return fail(
      "RATE_LIMITED",
      "Too many availability checks. Please wait a moment and try again."
    );
  }

  try {
    const context = await getBookingConflictContextForTimestamp({
      slug: input.slug,
      startsAtIso: input.startsAt,
      allowTeamPreview: true,
      branchId: input.branchId,
    });

    if (!context) {
      return fail("NOT_FOUND", "This booking portal is unavailable.");
    }

    if (input.serviceId) {
      const serviceExists = context.services.some(
        (service) => service.id === input.serviceId
      );
      if (!serviceExists) {
        return fail(
          "NOT_FOUND",
          "The selected service is no longer available for booking.",
          { serviceId: ["Service not found or inactive."] }
        );
      }
    }

    if (input.packageIds.length > 0) {
      const availablePkgIds = new Set((context.packages ?? []).map((pkg) => pkg.id));
      const missingPkg = input.packageIds.some((id) => !availablePkgIds.has(id));
      if (missingPkg) {
        return fail(
          "NOT_FOUND",
          "One or more selected packages are no longer available for booking.",
          { packageIds: ["Package not found or inactive."] }
        );
      }
    }

    if (input.staffId) {
      const staffExists = context.staff.some(
        (member) => member.id === input.staffId
      );
      if (!staffExists) {
        return fail(
          "NOT_FOUND",
          "The selected staff member is no longer available.",
          { staffId: ["Staff member not found or inactive."] }
        );
      }
    }

    const preview = evaluateAppointmentConflict(context, {
      serviceId: input.serviceId ?? null,
      extraServiceIds: input.extraServiceIds,
      packageIds: input.packageIds,
      addonIds: input.addonIds,
      staffId: input.staffId,
      startsAt: input.startsAt,
    });

    return { ok: true, data: preview };
  } catch {
    return fail(
      "INTERNAL_ERROR",
      "Unable to verify appointment availability right now. Please try again."
    );
  }
}

export async function submitPublicBooking(
  rawInput: z.input<typeof createPublicBookingInputSchema>
): Promise<ActionResult<PublicBookingResultDto>> {
  const parsed = createPublicBookingInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return fail(
      "VALIDATION_ERROR",
      "Please check your booking details and try again.",
      formatFieldErrors(parsed.error)
    );
  }

  const result = await submitPublicBookingData(parsed.data);
  if (result.ok) {
    deliverSoon();
    revalidatePath(`/${parsed.data.slug}/book`);
    revalidatePath(`/${parsed.data.slug}/dashboard`);
    revalidatePath(`/${parsed.data.slug}/dashboard/appointments`);
  }
  return result;
}
