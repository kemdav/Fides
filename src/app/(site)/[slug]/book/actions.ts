"use server";

import { deliverSoon } from "@/features/user-notifications/delivery";
import { issueOneTimeQrPass } from "@/features/qr-passes/service";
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
import { resolveOnlineBookingStatus } from "@/lib/booking/policies";
import {
  getBookingAvailabilityContext,
  getBookingConflictContextForTimestamp,
  getBookingConflictContextWithMeta,
} from "@/lib/booking/queries";
import { logError } from "@/lib/log";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { limitByClient, MINUTES } from "@/lib/rate-limit";
import { isSitePublic } from "@/lib/storefront/visibility";
import { getAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  createPublicBookingInputSchema,
  getAvailableSlotsInputSchema,
  previewAppointmentConflictInputSchema,
  type CreatePublicBookingInput,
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

function stripPgErrorCode(rawMessage: string): string {
  return rawMessage.replace(/^[A-Z0-9_]+:\s*/, "").trim() || rawMessage;
}

function mapPublicBookingRpcError<T>(message: string): ActionResult<T> {
  if (message.includes("ONLINE_BOOKING_LIMIT")) {
    return fail(
      "UNAVAILABLE",
      "This business has reached its monthly online booking limit. Please contact the business directly to schedule."
    );
  }
  if (message.includes("SERVICE_UNAVAILABLE") || message.includes("UNAVAILABLE")) {
    return fail("UNAVAILABLE", stripPgErrorCode(message));
  }
  if (message.includes("VALIDATION_ERROR") || message.includes("INVALID_TIME")) {
    return fail("VALIDATION_ERROR", stripPgErrorCode(message));
  }
  if (
    message.includes("LEAD_TIME_VIOLATION") ||
    message.includes("OUTSIDE_BOOKING_WINDOW") ||
    message.includes("SLOT_TAKEN") ||
    message.includes("STAFF_UNAVAILABLE")
  ) {
    return fail("CONFLICT", stripPgErrorCode(message));
  }
  return fail("INTERNAL_ERROR", "Unable to complete your booking right now. Please try again.");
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

  const input: CreatePublicBookingInput = parsed.data;

  if (
    await limitByClient(
      "public-booking-submit",
      { limit: 15, windowMs: MINUTES },
      input.slug
    )
  ) {
    return fail(
      "RATE_LIMITED",
      "Too many booking attempts. Please wait a moment and try again."
    );
  }

  // every booking emails this address, so one visitor cannot flood it
  if (await limitByClient("public-booking-email", { limit: 5, windowMs: 60 * MINUTES }, input.customerEmail.toLowerCase())) {
    return fail("RATE_LIMITED", "Too many bookings for this email address. Please try again later.");
  }

  try {
    const resolved = await getBookingConflictContextWithMeta({
      slug: input.slug,
      startsAtIso: input.startsAt,
      allowTeamPreview: true,
      branchId: input.branchId,
    });
    if (!resolved) {
      return fail("NOT_FOUND", "This booking portal is unavailable.");
    }

    const sessionClient = await createClient();
    if (!isSitePublic("active", resolved.isPublished)) {
      const teamAccess = await resolveTenantAccess(sessionClient, resolved.tenantId);
      if (!teamAccess) {
        return fail(
          "UNAVAILABLE",
          "This storefront is currently offline and not accepting online bookings."
        );
      }
    }

    const preview = evaluateAppointmentConflict(resolved.context, {
      serviceId: input.serviceId ?? null,
      extraServiceIds: input.extraServiceIds,
      packageIds: input.packageIds,
      addonIds: input.addonIds,
      staffId: input.staffId,
      startsAt: input.startsAt,
    });

    if (preview.hasConflict) {
      const code =
        preview.reasonCode === "INVALID_TIME"
          ? "VALIDATION_ERROR"
          : preview.reasonCode === "SERVICE_UNAVAILABLE"
            ? "UNAVAILABLE"
            : "CONFLICT";
      return fail(
        code,
        preview.message ?? "That time slot is no longer available. Please choose another time."
      );
    }

    const admin = getAdminClient();
    if (!admin) {
      return fail(
        "INTERNAL_ERROR",
        "Online booking service is temporarily unavailable."
      );
    }

    // Attach customer profile if signed in (skipping internal merchant operators testing public flow)
    const {
      data: { user },
    } = await sessionClient.auth.getUser();

    let customerProfileId: string | null = null;
    if (user) {
      const { data: membership } = await admin
        .from("tenant_memberships")
        .select("role")
        .eq("tenant_id", resolved.tenantId)
        .eq("profile_id", user.id)
        .maybeSingle();
      if (!membership || membership.role === "customer") {
        customerProfileId = user.id;
      }
    }

    const targetStaffId = input.staffId ?? preview.assignedStaffId;
    const { data, error } = await admin.rpc("create_public_booking", {
      p_tenant_id: resolved.tenantId,
      p_service_id: input.serviceId ?? null,
      p_extra_service_ids: input.extraServiceIds,
      p_package_ids: input.packageIds,
      p_addon_ids: input.addonIds,
      p_staff_id: targetStaffId ?? undefined,
      p_starts_at: input.startsAt,
      p_customer_name: input.customerName,
      p_customer_email: input.customerEmail,
      p_customer_phone: input.customerPhone,
      p_notes: input.notes ?? null,
      p_customer_profile_id: customerProfileId,
    });

    if (error || !data?.[0]) {
      if (error?.message) {
        return mapPublicBookingRpcError(error.message);
      }
      return fail(
        "INTERNAL_ERROR",
        "Unable to complete your booking right now. Please try again."
      );
    }

    const created = data[0];
    const resolvedStatus =
      created.status === "confirmed" || created.status === "pending_approval"
        ? created.status
        : resolveOnlineBookingStatus(resolved.context.rules.autoConfirm);

    const qrPass =
      resolvedStatus === "confirmed"
        ? await issueOneTimeQrPass(resolved.tenantId, created.appointment_id, created.ends_at)
        : null;

    deliverSoon();
    revalidatePath(`/${resolved.slug}/book`);
    revalidatePath(`/${resolved.slug}/dashboard`);
    revalidatePath(`/${resolved.slug}/dashboard/appointments`);

    return {
      ok: true,
      data: {
        appointmentId: created.appointment_id,
        status: resolvedStatus,
        startsAt: created.starts_at,
        endsAt: created.ends_at,
        assignedStaffId: created.staff_id,
        assignedStaffName: created.staff_name,
        totalDurationMinutes: created.total_duration_minutes,
        bufferMinutes: created.buffer_minutes,
        totalPriceCents: created.total_cents,
        timezone: created.timezone,
        autoConfirmed: resolved.context.rules.autoConfirm,
        qrPassToken: qrPass?.token ?? null,
        qrPassExpiresAt: qrPass?.expiresAt ?? null,
      },
    };
  } catch (error) {
    logError("booking.public", error);
    return fail(
      "INTERNAL_ERROR",
      "Unable to complete your booking right now. Please try again."
    );
  }
}
