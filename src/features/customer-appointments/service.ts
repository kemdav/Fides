import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  computeAvailableSlots,
  evaluateAppointmentConflict,
} from "@/lib/booking/availability";
import type { CustomerAppointmentMutationResultDto } from "@/lib/booking/dtos";
import { evaluateCustomerSelfServiceWindow } from "@/lib/booking/policies";
import {
  getBookingAvailabilityContext,
  getBookingConflictContextByTenantId,
  getTenantBookingRules,
} from "@/lib/booking/queries";
import { logError } from "@/lib/log";
import { isTenantOpen, SUSPENDED_MESSAGE } from "@/lib/merchant/tenant-status";
import { fail, ok, type ActionResult } from "@/lib/result";
import { createAdminClient, getAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/types/database.types";
import {
  mapRawCustomerAppointment,
  type CustomerAppointmentReviewDto,
  type CustomerAppointmentsPageData,
} from "./mappers";
import { bookedMinutes, withBookedDuration } from "./model";
import {
  fetchCustomerAppointmentsForTenant,
  fetchCustomerReviewByAppointment,
  fetchTenantClosedWeekdays,
  insertCustomerReview,
} from "./queries";
import type {
  CustomerCancelAppointmentInput,
  CustomerRescheduleAppointmentInput,
  GetCustomerRescheduleSlotsInput,
  SubmitCustomerReviewInput,
} from "./schema";

type AppSupabase = SupabaseClient<Database>;

/** who is asking: a signed-in customer, or someone holding the private link from the booking email */
export type BookingOwner = { kind: "account"; userId: string; supabase: AppSupabase } | { kind: "link" };

const NOT_YOURS = "We could not find this appointment in your account.";

const readerFor = (owner: BookingOwner): AppSupabase =>
  owner.kind === "link" ? createAdminClient() : (getAdminClient() ?? owner.supabase);

function stripErrorPrefix(message: string): string {
  return message.replace(/^[A-Z0-9_]+:\s*/, "").trim() || message;
}

function mapCustomerMutationError(message: string): ActionResult<never> {
  if (message.includes("UNAUTHORIZED")) {
    return fail("UNAUTHENTICATED", stripErrorPrefix(message));
  }
  if (message.includes("NOT_FOUND")) {
    return fail("NOT_FOUND", stripErrorPrefix(message));
  }
  if (
    message.includes("CANCELLATION_WINDOW_EXPIRED") ||
    message.includes("RESCHEDULE_WINDOW_EXPIRED") ||
    message.includes("APPOINTMENT_NOT_CANCELLABLE") ||
    message.includes("APPOINTMENT_NOT_RESCHEDULABLE")
  ) {
    return fail("INVALID_STATE", stripErrorPrefix(message));
  }
  if (
    message.includes("LEAD_TIME_VIOLATION") ||
    message.includes("OUTSIDE_BOOKING_WINDOW") ||
    message.includes("SLOT_TAKEN") ||
    message.includes("STAFF_UNAVAILABLE")
  ) {
    return fail("CONFLICT", stripErrorPrefix(message));
  }
  if (message.includes("UNAVAILABLE")) {
    return fail("INVALID_STATE", stripErrorPrefix(message));
  }
  return fail(
    "INTERNAL",
    "Unable to update your appointment right now. Please try again."
  );
}

export async function readOwnedAppointment(
  owner: BookingOwner,
  tenantId: string,
  appointmentId: string
): Promise<{
  id: string;
  customerId: string | null;
  branchId: string;
  startsAt: string;
  endsAt: string;
  status: Database["public"]["Enums"]["appointment_status"];
  staffId: string;
  serviceIds: string[];
  packageIds: string[];
  addonIds: string[];
  tenantSlug: string | null;
} | null> {
  const query = readerFor(owner)
    .from("appointments")
    .select(
      "id, customer_id, branch_id, starts_at, ends_at, status, staff_id, tenants(slug), customers!inner(profile_id), appointment_services(service_id, package_id, addon_id)"
    )
    .eq("tenant_id", tenantId)
    .eq("id", appointmentId);
  const { data, error } = await (owner.kind === "account" ? query.eq("customers.profile_id", owner.userId) : query).maybeSingle();

  if (error) {
    throw new Error(`Failed to verify customer appointment: ${error.message}`);
  }
  if (!data) return null;

  const tenant = Array.isArray(data.tenants) ? data.tenants[0] : data.tenants;
  const lines = data.appointment_services ?? [];
  return {
    id: data.id,
    customerId: data.customer_id,
    branchId: data.branch_id,
    startsAt: data.starts_at,
    endsAt: data.ends_at,
    status: data.status,
    staffId: data.staff_id,
    serviceIds: lines
      .map((line) => line.service_id)
      .filter((id): id is string => typeof id === "string" && id.length > 0),
    packageIds: lines
      .map((line) => line.package_id)
      .filter((id): id is string => typeof id === "string" && id.length > 0),
    addonIds: lines
      .map((line) => line.addon_id)
      .filter((id): id is string => typeof id === "string" && id.length > 0),
    tenantSlug: tenant?.slug ?? null,
  };
}

export async function listCustomerAppointments(
  supabase: AppSupabase,
  userId: string,
  tenantId: string
): Promise<ActionResult<CustomerAppointmentsPageData>> {
  try {
    const reader = getAdminClient() ?? supabase;
    const [rows, rules, closedWeekdays] = await Promise.all([
      fetchCustomerAppointmentsForTenant(supabase, userId, tenantId),
      getTenantBookingRules(reader, tenantId),
      fetchTenantClosedWeekdays(reader, tenantId),
    ]);

    const nowMs = Date.now();
    return ok({
      appointments: rows.map((row) => mapRawCustomerAppointment(row, nowMs)),
      rules: {
        timezone: rules.timezone,
        bookingLeadTimeMinutes: rules.bookingLeadTimeMinutes,
        maxAdvanceDays: rules.maxAdvanceDays,
        cancellationWindowHours: rules.cancellationWindowHours ?? 24,
        rescheduleWindowHours: rules.rescheduleWindowHours ?? 24,
        cancellationPolicyNotes: rules.cancellationPolicyNotes ?? null,
        autoConfirm: rules.autoConfirm,
        closedWeekdays,
      },
    });
  } catch (error) {
    logError("customer-appointments.list", error);
    return fail(
      "INTERNAL",
      "Couldn’t load your appointments right now. Please try again."
    );
  }
}

export async function getCustomerRescheduleSlots(
  supabase: AppSupabase,
  userId: string,
  input: GetCustomerRescheduleSlotsInput
): Promise<ActionResult<{ slots: Array<{ startsAt: string; label: string }> }>> {
  try {
    const owned = await readOwnedAppointment(
      { kind: "account", userId, supabase },
      input.tenantId,
      input.appointmentId
    );
    if (!owned) {
      return fail(
        "NOT_FOUND",
        "We could not find this appointment in your account."
      );
    }

    const reader = getAdminClient() ?? supabase;
    if (!(await isTenantOpen(reader, input.tenantId))) {
      return fail("INVALID_STATE", SUSPENDED_MESSAGE);
    }

    if (owned.status !== "pending_approval" && owned.status !== "confirmed") {
      return fail(
        "INVALID_STATE",
        "This appointment can no longer be rescheduled online."
      );
    }

    if (!owned.tenantSlug) {
      return fail("INVALID_STATE", "This business workspace is unavailable.");
    }

    const context = await getBookingAvailabilityContext({
      slug: owned.tenantSlug,
      fromDate: input.date,
      toDate: input.date,
      branchId: owned.branchId,
      excludeAppointmentId: input.appointmentId,
    });

    if (!context) {
      return fail(
        "INVALID_STATE",
        "This business workspace is currently unavailable."
      );
    }

    const windowCheck = evaluateCustomerSelfServiceWindow({
      action: "reschedule",
      appointmentStartsAt: owned.startsAt,
      cancellationWindowHours: context.rules.cancellationWindowHours,
      rescheduleWindowHours: context.rules.rescheduleWindowHours,
      cancellationPolicyNotes: context.rules.cancellationPolicyNotes,
    });

    if (!windowCheck.allowed) {
      return fail(
        "INVALID_STATE",
        windowCheck.message ??
          "Rescheduling is no longer permitted online for this appointment."
      );
    }

    const [primaryServiceId, ...extraServiceIds] = owned.serviceIds;
    if (!primaryServiceId && owned.packageIds.length === 0) {
      return fail(
        "INVALID_STATE",
        "This appointment cannot be rescheduled online. Please contact the business."
      );
    }

    const computed = computeAvailableSlots(context, {
      serviceId: primaryServiceId ?? null,
      extraServiceIds,
      packageIds: owned.packageIds,
      addonIds: owned.addonIds,
      staffId: owned.staffId,
      fromDate: input.date,
      toDate: input.date,
    });

    if (!computed) {
      return fail(
        "INVALID_STATE",
        "This service is no longer available for online rescheduling. Please contact the business."
      );
    }

    const day = computed.days[0];
    const currentStartMs = Date.parse(owned.startsAt);
    const slots = (day?.slots ?? [])
      .filter(
        (slot) => slot.available && Date.parse(slot.startsAt) !== currentStartMs
      )
      .map((slot) => ({
        startsAt: slot.startsAt,
        label: slot.startTimeLabel,
      }));

    return ok({ slots });
  } catch {
    return fail(
      "INTERNAL",
      "Unable to check available times right now. Please try again."
    );
  }
}

export async function cancelCustomerAppointment(
  owner: BookingOwner,
  input: CustomerCancelAppointmentInput
): Promise<
  ActionResult<
    CustomerAppointmentMutationResultDto & { tenantSlug: string | null }
  >
> {
  try {
    const reader = readerFor(owner);
    const [owned, rules] = await Promise.all([
      readOwnedAppointment(owner, input.tenantId, input.appointmentId),
      getTenantBookingRules(reader, input.tenantId),
    ]);

    if (!owned) {
      return fail("NOT_FOUND", NOT_YOURS);
    }
    if (!(await isTenantOpen(reader, input.tenantId))) {
      return fail("INVALID_STATE", SUSPENDED_MESSAGE);
    }

    if (owned.status !== "pending_approval" && owned.status !== "confirmed") {
      return fail(
        "INVALID_STATE",
        "This appointment can no longer be cancelled online."
      );
    }

    const windowCheck = evaluateCustomerSelfServiceWindow({
      action: "cancel",
      appointmentStartsAt: owned.startsAt,
      cancellationWindowHours: rules.cancellationWindowHours,
      rescheduleWindowHours: rules.rescheduleWindowHours,
      cancellationPolicyNotes: rules.cancellationPolicyNotes,
    });

    if (!windowCheck.allowed) {
      return fail(
        "INVALID_STATE",
        windowCheck.message ??
          "Cancellations are no longer permitted online for this appointment time."
      );
    }

    const args = {
      p_tenant_id: input.tenantId,
      p_appointment_id: input.appointmentId,
      p_reason: input.reason ?? undefined,
    };
    // a link has no session, so the server calls the version only it can reach
    const { data, error } = owner.kind === "account"
      ? await owner.supabase.rpc("cancel_customer_appointment", args)
      : await createAdminClient().rpc("cancel_booking_for_customer", args);

    if (error || !data?.[0]) {
      return error?.message
        ? mapCustomerMutationError(error.message)
        : fail("INTERNAL", "Could not cancel appointment.");
    }

    return ok({
      appointmentId: data[0].appointment_id,
      status: "cancelled",
      tenantSlug: owned.tenantSlug,
    });
  } catch (error) {
    logError("booking.cancel", error);
    return fail("INTERNAL", "Unable to cancel your appointment right now.");
  }
}

export async function rescheduleCustomerAppointment(
  owner: BookingOwner,
  input: CustomerRescheduleAppointmentInput
): Promise<
  ActionResult<
    CustomerAppointmentMutationResultDto & { tenantSlug: string | null }
  >
> {
  try {
    const owned = await readOwnedAppointment(owner, input.tenantId, input.appointmentId);
    if (!owned) {
      return fail("NOT_FOUND", NOT_YOURS);
    }
    const reader = readerFor(owner);
    if (!(await isTenantOpen(reader, input.tenantId))) {
      return fail("INVALID_STATE", SUSPENDED_MESSAGE);
    }

    const conflictContext = await getBookingConflictContextByTenantId({
      tenantId: input.tenantId,
      startsAtIso: input.startsAt,
      branchId: owned.branchId,
      excludeAppointmentId: input.appointmentId,
    });
    if (!conflictContext) {
      return fail(
        "INVALID_STATE",
        "This business workspace is currently unavailable."
      );
    }

    if (
      (owned.status !== "pending_approval" && owned.status !== "confirmed") ||
      Date.parse(owned.startsAt) !== Date.parse(input.expectedStart)
    ) {
      return fail(
        "INVALID_STATE",
        "This appointment changed or can no longer be rescheduled."
      );
    }

    const windowCheck = evaluateCustomerSelfServiceWindow({
      action: "reschedule",
      appointmentStartsAt: owned.startsAt,
      cancellationWindowHours:
        conflictContext.context.rules.cancellationWindowHours,
      rescheduleWindowHours:
        conflictContext.context.rules.rescheduleWindowHours,
      cancellationPolicyNotes:
        conflictContext.context.rules.cancellationPolicyNotes,
    });

    if (!windowCheck.allowed) {
      return fail(
        "INVALID_STATE",
        windowCheck.message ??
          "Rescheduling is no longer permitted online for this appointment time."
      );
    }

    const [primaryServiceId, ...extraServiceIds] = owned.serviceIds;
    if (primaryServiceId || owned.packageIds.length > 0) {
      const isSingleService =
        Boolean(primaryServiceId) &&
        extraServiceIds.length === 0 &&
        owned.packageIds.length === 0 &&
        owned.addonIds.length === 0;
      const context =
        isSingleService && primaryServiceId
          ? withBookedDuration(
              conflictContext.context,
              primaryServiceId,
              bookedMinutes(owned.startsAt, owned.endsAt)
            )
          : conflictContext.context;
      const preview = evaluateAppointmentConflict(context, {
        serviceId: primaryServiceId ?? null,
        extraServiceIds,
        packageIds: owned.packageIds,
        addonIds: owned.addonIds,
        staffId: owned.staffId,
        startsAt: input.startsAt,
      });

      if (preview.hasConflict) {
        const code =
          preview.reasonCode === "INVALID_TIME" ? "VALIDATION" : "CONFLICT";
        return fail(
          code,
          preview.message ??
            "That time slot is unavailable. Please choose another time."
        );
      }
    }

    const args = {
      p_tenant_id: input.tenantId,
      p_appointment_id: input.appointmentId,
      p_starts_at: input.startsAt,
      p_expected_start: input.expectedStart,
    };
    const { data, error } = owner.kind === "account"
      ? await owner.supabase.rpc("reschedule_customer_appointment", args)
      : await createAdminClient().rpc("reschedule_booking_for_customer", args);

    if (error || !data?.[0]) {
      return error?.message
        ? mapCustomerMutationError(error.message)
        : fail("INTERNAL", "Could not reschedule appointment.");
    }

    const updated = data[0];
    return ok({
      appointmentId: updated.appointment_id,
      status:
        updated.status === "pending_approval"
          ? "pending_approval"
          : "confirmed",
      startsAt: updated.starts_at,
      endsAt: updated.ends_at,
      tenantSlug: owned.tenantSlug,
    });
  } catch (error) {
    logError("booking.reschedule", error);
    return fail(
      "INTERNAL",
      "Unable to reschedule your appointment right now."
    );
  }
}

export async function submitCustomerReview(
  supabase: AppSupabase,
  userId: string,
  input: SubmitCustomerReviewInput
): Promise<
  ActionResult<CustomerAppointmentReviewDto & { tenantSlug: string | null }>
> {
  try {
    const owned = await readOwnedAppointment(
      { kind: "account", userId, supabase },
      input.tenantId,
      input.appointmentId
    );

    if (!owned || !owned.customerId) {
      return fail(
        "NOT_FOUND",
        "We could not find this appointment in your account."
      );
    }

    const reader = getAdminClient() ?? supabase;
    if (!(await isTenantOpen(reader, input.tenantId))) {
      return fail("INVALID_STATE", SUSPENDED_MESSAGE);
    }

    if (owned.status !== "completed") {
      return fail(
        "INVALID_STATE",
        "Only completed visits can be reviewed."
      );
    }

    const existing = await fetchCustomerReviewByAppointment(
      supabase,
      input.tenantId,
      input.appointmentId
    );
    if (existing) {
      return fail("CONFLICT", "This visit has already been reviewed.");
    }

    const created = await insertCustomerReview(supabase, {
      tenantId: input.tenantId,
      customerId: owned.customerId,
      appointmentId: input.appointmentId,
      staffId: owned.staffId,
      rating: input.rating,
      comment: input.comment,
    });

    return ok({
      id: created.id,
      appointmentId: created.appointment_id,
      rating: created.rating,
      comment: created.comment,
      status: created.status,
      createdAt: created.created_at,
      tenantSlug: owned.tenantSlug,
    });
  } catch (error) {
    const pgCode =
      error &&
      typeof error === "object" &&
      "code" in error &&
      typeof error.code === "string"
        ? error.code
        : "";
    if (pgCode === "23505") {
      return fail("CONFLICT", "This visit has already been reviewed.");
    }
    if (pgCode === "42501") {
      return fail(
        "FORBIDDEN",
        "You can only submit reviews for your own completed visits."
      );
    }
    return fail("INTERNAL", "Unable to submit your review right now.");
  }
}
