import "server-only";

import type { ActionResult, PublicBookingResultDto } from "@/lib/booking/dtos";
import { issueOneTimeQrPass } from "@/features/qr-passes/service";
import { evaluateAppointmentConflict } from "@/lib/booking/availability";
import { resolveOnlineBookingStatus } from "@/lib/booking/policies";
import { getBookingConflictContextWithMeta } from "@/lib/booking/queries";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { limitByClient, MINUTES } from "@/lib/rate-limit";
import { isSitePublic } from "@/lib/storefront/visibility";
import { getAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { CreatePublicBookingInput } from "@/lib/validations/booking";
import { logError } from "@/lib/log";

function fail<T>(
  code: Extract<ActionResult<T>, { ok: false }>["error"]["code"],
  message: string
): ActionResult<T> {
  return { ok: false, error: { code, message } };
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

export async function submitPublicBookingData(
  input: CreatePublicBookingInput
): Promise<ActionResult<PublicBookingResultDto>> {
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

    const {
      data: { user },
    } = await sessionClient.auth.getUser();

    let customerProfileId: string | null = null;
    if (user) {
      const { data: membership, error: membershipError } = await admin
        .from("tenant_memberships")
        .select("role")
        .eq("tenant_id", resolved.tenantId)
        .eq("profile_id", user.id)
        .maybeSingle();
      if (membershipError) {
        logError("booking.submit.membership", membershipError);
        return fail("INTERNAL_ERROR", "Unable to complete your booking right now. Please try again.");
      }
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
      if (error?.message) return mapPublicBookingRpcError(error.message);
      return fail(
        "INTERNAL_ERROR",
        "Unable to complete your booking right now. Please try again."
      );
    }

    const created = data[0];
    const status =
      created.status === "confirmed" || created.status === "pending_approval"
        ? created.status
        : resolveOnlineBookingStatus(resolved.context.rules.autoConfirm);

    const qrPass =
      status === "confirmed"
        ? await issueOneTimeQrPass(resolved.tenantId, created.appointment_id, created.ends_at)
        : null;

    return {
      ok: true,
      data: {
        appointmentId: created.appointment_id,
        status,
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
    logError("booking.submit", error);
    return fail(
      "INTERNAL_ERROR",
      "Unable to complete your booking right now. Please try again."
    );
  }
}
