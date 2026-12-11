"use server";

import { revalidatePath } from "next/cache";
import { deliverSoon } from "@/features/user-notifications/delivery";
import { createClient } from "@/lib/supabase/server";
import {
  getDateKeyInTimezone,
  zonedDateTimeToUtc,
} from "@/lib/booking/availability";
import {
  hasBufferedIntervalOverlap,
  resolveEffectiveBufferMinutes,
} from "@/lib/booking/policies";
import { resolveBookingCatalogSelection } from "@/lib/booking/pricing";
import {
  getTenantBookingRules,
  loadActiveBookingCatalog,
} from "@/lib/booking/queries";
import { createWalkInAppointmentInputSchema } from "@/lib/validations/booking";
import { assignableSlotsInput, convertEntryInput, waitlistInput, waitlistStatusInput, workspaceInput } from "@/features/walk-ins/schema";
import { dbErrorMessage, type DbError } from "@/lib/db-errors";
import { safely } from "@/lib/safe-action";
import { likeLiteral } from "@/lib/search";
import { firstIssue } from "@/lib/validations/fields";
import type { z } from "zod";
import {
  buildTenantIso,
  computeAvailableSlotsForStaff,
  getWalkInWorkspaceData,
  resolveMerchantTenantId,
  resolveWalkInDesk,
  waitlistBranchId,
} from "@/lib/merchant/walk-ins";
import type {
  AssignableSlotOption,
  WaitlistStatus,
  WalkInWorkspaceData,
} from "@/types/walk-ins";

export type WalkInActionResult<T = unknown> =
  | { success: true; message: string; data?: T }
  | { success: false; error: string; code?: "SLOT_UNAVAILABLE" | "VALIDATION" | "AUTH" | "UNKNOWN" };

function revalidateWalkInPaths() {
  deliverSoon();
  revalidatePath("/[slug]/dashboard/walk-ins", "page");
  revalidatePath("/[slug]/dashboard/appointments", "page");
  revalidatePath("/[slug]/dashboard/payments", "page");
  revalidatePath("/[slug]/dashboard/reports", "page");
  revalidatePath("/[slug]/dashboard/reports/bir", "page");
  revalidatePath("/[slug]/dashboard", "page");
}

function parseRpcError(failure?: DbError | null): {
  error: string;
  code: "SLOT_UNAVAILABLE" | "UNKNOWN";
} {
  const message = failure?.message ?? "";
  if (message.includes("SLOT_UNAVAILABLE")) {
    return {
      error:
        "This staff member already has a booking in that slot. Add the customer to the waiting list instead so existing bookings remain protected.",
      code: "SLOT_UNAVAILABLE",
    };
  }
  if (message.includes("WAITLIST_NOT_CONVERTIBLE")) {
    return {
      error: "This waiting list entry has already been processed.",
      code: "UNKNOWN",
    };
  }
  return { error: dbErrorMessage("walk-ins.rpc", failure, "The booking could not be saved. Please try again."), code: "UNKNOWN" };
}

/** checks the input, then runs the work so that nothing unexpected reaches the screen as a crash */
async function checked<S extends z.ZodType, T>(
  scope: string,
  schema: S,
  input: unknown,
  work: (data: z.output<S>) => Promise<WalkInActionResult<T>>
): Promise<WalkInActionResult<T>> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { success: false, error: firstIssue(parsed.error), code: "VALIDATION" };
  return safely<WalkInActionResult<T>>(scope, { success: false, error: "Something went wrong. Please try again.", code: "UNKNOWN" }, () => work(parsed.data));
}

async function resolveOrCreateCustomer(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  fullName: string,
  email?: string,
  phone?: string
): Promise<string | null> {
  const cleanName = fullName.trim();
  const cleanPhone = phone?.trim() || null;
  const cleanEmail = email?.trim() || null;

  // 1. Reuse existing customer only if BOTH phone and name match
  if (cleanPhone) {
    const { data: exactMatch } = await supabase
      .from("customers")
      .select("id")
      .eq("tenant_id", tenantId)
      .eq("phone", cleanPhone)
      .ilike("full_name", likeLiteral(cleanName))
      .limit(1)
      .maybeSingle();

    if (exactMatch?.id) return exactMatch.id;
  } else {
    const { data: byName } = await supabase
      .from("customers")
      .select("id")
      .eq("tenant_id", tenantId)
      .ilike("full_name", likeLiteral(cleanName))
      .limit(1)
      .maybeSingle();

    if (byName?.id) return byName.id;
  }

  // 2. Otherwise create a new customer with the exact inputted name
  const { data: created, error: insertError } = await supabase
    .from("customers")
    .insert({
      tenant_id: tenantId,
      full_name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
    })
    .select("id")
    .single();

  if (created?.id) return created.id;

  // 3. Fallback if a unique phone constraint rejects duplicate phone numbers
  if (insertError?.code === "23505" && cleanPhone) {
    const { data: existing } = await supabase
      .from("customers")
      .update({
        full_name: cleanName,
        ...(cleanEmail ? { email: cleanEmail } : {}),
      })
      .eq("tenant_id", tenantId)
      .eq("phone", cleanPhone)
      .select("id")
      .limit(1)
      .maybeSingle();

    if (existing?.id) return existing.id;
  }

  return null;
}

/**
 * Load fresh workspace data (used by client refresh & Realtime updates).
 */
export async function getWalkInWorkspaceAction(
  tenantIdParam?: string
): Promise<WalkInActionResult<WalkInWorkspaceData>> {
  return checked("walk-ins.workspace", workspaceInput, tenantIdParam, async (tenantId) => {
    const data = await getWalkInWorkspaceData(tenantId);
    if (!data) {
      return { success: false, error: "Unable to resolve merchant workspace.", code: "AUTH" };
    }
    return { success: true, message: "Loaded.", data };
  });
}

/**
 * Compute conflict-free slots for a staff member on a given date (Assign a slot modal).
 */
export async function getAssignableSlotsAction(input: {
  tenantId?: string;
  staffId: string;
  date: string;
  durationMinutes: number;
  serviceBufferMinutes?: number;
}): Promise<WalkInActionResult<AssignableSlotOption[]>> {
  return checked("walk-ins.slots", assignableSlotsInput, input, loadAssignableSlots);
}

async function loadAssignableSlots(input: z.output<typeof assignableSlotsInput>): Promise<WalkInActionResult<AssignableSlotOption[]>> {
  const supabase = await createClient();
  const tenantId = await resolveMerchantTenantId(supabase, input.tenantId);
  if (!tenantId) {
    return { success: false, error: "Authentication required.", code: "AUTH" };
  }

  const rules = await getTenantBookingRules(supabase, tenantId);
  const effectiveBuffer = resolveEffectiveBufferMinutes(
    input.serviceBufferMinutes,
    rules.defaultBufferMinutes
  );
  const bufferMs = effectiveBuffer * 60_000;
  const dayStartDate = zonedDateTimeToUtc(input.date, 0, rules.timezone);
  const dayEndDate = zonedDateTimeToUtc(input.date, 24 * 60, rules.timezone);
  const paddedStartIso = new Date(dayStartDate.getTime() - bufferMs).toISOString();
  const paddedEndIso = new Date(dayEndDate.getTime() + bufferMs).toISOString();

  const { data: appts, error } = await supabase
    .from("appointments")
    .select("staff_id, starts_at, ends_at, appointment_services(staff_id)")
    .eq("tenant_id", tenantId)
    .in("status", ["pending_approval", "confirmed", "checked_in", "in_service"])
    .lt("starts_at", paddedEndIso)
    .gt("ends_at", paddedStartIso);

  if (error) {
    return { success: false, error: dbErrorMessage("walk-ins.slots", error, "Times could not be loaded."), code: "UNKNOWN" };
  }

  const busyIntervals = (appts ?? [])
    .filter(
      (a) =>
        a.staff_id === input.staffId ||
        (a.appointment_services ?? []).some(
          (line) => line.staff_id === input.staffId
        )
    )
    .map((a) => ({
      staffId: input.staffId,
      startMs: new Date(a.starts_at).getTime(),
      endMs: new Date(a.ends_at).getTime(),
    }));

  const slots = computeAvailableSlotsForStaff({
    dateStr: input.date,
    staffId: input.staffId,
    durationMinutes: input.durationMinutes,
    busyIntervals,
    slotIntervalMinutes: rules.slotIntervalMinutes,
    bufferMinutes: effectiveBuffer,
    timezone: rules.timezone,
  });

  return { success: true, message: "Slots loaded.", data: slots };
}

/**
 * Create an immediate walk-in appointment with strict overlap protection.
 */
type CreatedWalkIn = {
  id: string;
  startsAt: string;
  customerName: string;
  serviceName: string;
  staffName: string;
};

export async function createSafeWalkInAppointmentAction(rawInput: {
  tenantId?: string;
  customerName: string;
  customerEmail?: string;
  customerPhone: string;
  serviceId?: string | null;
  serviceIds?: string[];
  packageIds?: string[];
  addonIds?: string[];
  staffId: string; // pass "any" to auto-pick first available staff
  date: string;
  time: string;
  notes?: string;
}): Promise<WalkInActionResult<CreatedWalkIn>> {
  return checked("walk-ins.create", createWalkInAppointmentInputSchema, rawInput, createWalkIn);
}

async function createWalkIn(
  input: z.output<typeof createWalkInAppointmentInputSchema>
): Promise<WalkInActionResult<CreatedWalkIn>> {
  const supabase = await createClient();
  const desk = await resolveWalkInDesk(supabase, input.tenantId);
  if (!desk) {
    return { success: false, error: "Authentication required.", code: "AUTH" };
  }
  const { tenantId } = desk;
  const inBranch = desk.branchId ? { branch_id: desk.branchId } : {};

  const cleanName = input.customerName;
  const cleanPhone = input.customerPhone;

  const [rules, catalog] = await Promise.all([
    getTenantBookingRules(supabase, tenantId),
    loadActiveBookingCatalog(supabase, tenantId),
  ]);

  const selection = resolveBookingCatalogSelection(catalog, {
    serviceIds: input.serviceIds,
    packageIds: input.packageIds,
    addonIds: input.addonIds,
  });

  if (!selection.ok) {
    return { success: false, error: selection.message, code: "VALIDATION" };
  }

  const resolved = selection.data;
  const durationMinutes = resolved.totalDurationMinutes;
  const effectiveBuffer = resolveEffectiveBufferMinutes(
    resolved.maxServiceBufferMinutes,
    rules.defaultBufferMinutes
  );
  const targetDateKey =
    input.date || getDateKeyInTimezone(new Date(), rules.timezone);
  const startsAt = buildTenantIso(targetDateKey, input.time, rules.timezone);
  const startMs = Date.parse(startsAt);
  const endMs = startMs + durationMinutes * 60 * 1000;
  const endsAt = new Date(endMs).toISOString();
  const bufferMs = effectiveBuffer * 60_000;
  const paddedStartIso = new Date(startMs - bufferMs).toISOString();
  const paddedEndIso = new Date(endMs + bufferMs).toISOString();

  const requiredStaffRequirements = [
    ...resolved.selectedServices.map((service) => service.eligibleStaffIds),
    ...resolved.selectedPackages.flatMap((pkg) =>
      pkg.bundledServices.map((item) => item.eligibleStaffIds)
    ),
  ];
  const isStaffEligible = (candidateId: string): boolean =>
    requiredStaffRequirements.every(
      (allowed) => allowed.length === 0 || allowed.includes(candidateId)
    );

  // Resolve target staff (support "any" by finding first free staff member honoring buffer & skills)
  let targetStaffId = input.staffId;
  let targetStaffName = "Specialist";

  if (input.staffId === "any") {
    const [{ data: allStaff }, { data: overlapping }] = await Promise.all([
      supabase
        .from("staff_members")
        .select("id, full_name")
        .eq("tenant_id", tenantId)
        .eq("active", true)
        .match(inBranch)
        .order("full_name", { ascending: true }),
      supabase
        .from("appointments")
        .select("staff_id, starts_at, ends_at, appointment_services(staff_id)")
        .eq("tenant_id", tenantId)
        .in("status", ["pending_approval", "confirmed", "checked_in", "in_service"])
        .lt("starts_at", paddedEndIso)
        .gt("ends_at", paddedStartIso),
    ]);

    const candidates = (allStaff ?? []).filter((member) =>
      isStaffEligible(member.id)
    );

    if (rules.staffAssignmentMode === "specific_staff" && candidates.length > 0) {
      return {
        success: false,
        error:
          "Please select a specific staff member for this service (required by booking settings).",
        code: "VALIDATION",
      };
    }

    const freeStaff = candidates.find(
      (candidate) =>
        !(overlapping ?? []).some((appt) => {
          const applies =
            appt.staff_id === candidate.id ||
            (appt.appointment_services ?? []).some(
              (line) => line.staff_id === candidate.id
            );
          if (!applies) return false;
          return hasBufferedIntervalOverlap(
            startMs,
            endMs,
            Date.parse(appt.starts_at),
            Date.parse(appt.ends_at),
            effectiveBuffer
          );
        })
    );

    if (!freeStaff) {
      return {
        success: false,
        error:
          candidates.length > 0
            ? "All staff are occupied during this time slot (including cleanup buffer). Add the customer to the waiting list instead."
            : "No eligible active staff members are available for this selection.",
        code: candidates.length > 0 ? "SLOT_UNAVAILABLE" : "VALIDATION",
      };
    }

    targetStaffId = freeStaff.id;
    targetStaffName = freeStaff.full_name;
  } else {
    const { data: member } = await supabase
      .from("staff_members")
      .select("id, full_name")
      .eq("tenant_id", tenantId)
      .eq("id", input.staffId)
      .eq("active", true)
      .match(inBranch)
      .maybeSingle();

    if (!member) {
      return { success: false, error: "Selected staff member not found.", code: "VALIDATION" };
    }

    if (!isStaffEligible(member.id)) {
      return {
        success: false,
        error: "Selected staff member is not eligible for this selection.",
        code: "VALIDATION",
      };
    }

    targetStaffName = member.full_name;
  }

  const customerId = await resolveOrCreateCustomer(
    supabase,
    tenantId,
    cleanName,
    input.customerEmail,
    cleanPhone
  );

  const { data: rpcRows, error: rpcError } = await supabase.rpc(
    "create_walkin_appointment_safe",
    {
      p_tenant_id: tenantId,
      p_customer_id: customerId,
      p_staff_id: targetStaffId,
      p_service_id: resolved.selectedServices[0]?.id ?? null,
      p_starts_at: startsAt,
      p_ends_at: endsAt,
      p_total_cents: resolved.totalPriceCents,
      p_duration_minutes: durationMinutes,
      p_notes: input.notes?.trim() || null,
      p_timezone: rules.timezone,
      p_extra_service_ids: resolved.selectedServices.slice(1).map((s) => s.id),
      p_package_ids: resolved.selectedPackages.map((p) => p.id),
      p_addon_ids: resolved.selectedAddons.map((a) => a.id),
    }
  );

  if (rpcError || !rpcRows?.[0]) {
    const parsed = parseRpcError(rpcError);
    return { success: false, error: parsed.error, code: parsed.code };
  }

  revalidateWalkInPaths();

  return {
    success: true,
    message: "Walk-in appointment created.",
    data: {
      id: rpcRows[0].appointment_id,
      startsAt: rpcRows[0].starts_at,
      customerName: cleanName,
      serviceName:
        resolved.lineItems.map((line) => line.itemName).join(", ") || "Scheduled service",
      staffName: targetStaffName,
    },
  };
}

/**
 * Place a walk-in customer onto the standby waiting list.
 */
export async function addToWaitlistAction(input: {
  tenantId?: string;
  customerName: string;
  customerEmail?: string;
  customerPhone: string;
  serviceId?: string | null;
  staffId?: string | null; // null or "any" => Any available
  notes?: string;
}): Promise<WalkInActionResult<{ id: string; customerName: string }>> {
  return checked("walk-ins.waitlist", waitlistInput, input, joinWaitlist);
}

async function joinWaitlist(input: z.output<typeof waitlistInput>): Promise<WalkInActionResult<{ id: string; customerName: string }>> {
  const supabase = await createClient();
  const desk = await resolveWalkInDesk(supabase, input.tenantId);
  if (!desk) {
    return { success: false, error: "Authentication required.", code: "AUTH" };
  }
  const { tenantId } = desk;
  const inBranch = desk.branchId ? { branch_id: desk.branchId } : {};

  const cleanName = input.customerName;
  const cleanPhone = input.customerPhone;

  const customerId = await resolveOrCreateCustomer(
    supabase,
    tenantId,
    cleanName,
    input.customerEmail,
    cleanPhone
  );

  const normalizedStaffId =
    !input.staffId || input.staffId === "any" ? null : input.staffId;
  if (normalizedStaffId) {
    const { data: member } = await supabase.from("staff_members").select("id")
      .eq("tenant_id", tenantId).eq("id", normalizedStaffId).match(inBranch).maybeSingle();
    if (!member) {
      return { success: false, error: "Selected staff member not found.", code: "VALIDATION" };
    }
  }
  const branchId = await waitlistBranchId(supabase, tenantId, desk.branchId, normalizedStaffId);
  if (!branchId) {
    return { success: false, error: "This business has no branch to queue the customer at.", code: "VALIDATION" };
  }

  const { data: inserted, error } = await supabase
    .from("waitlist_entries")
    .insert({
      tenant_id: tenantId,
      customer_id: customerId,
      guest_name: cleanName,
      guest_phone: cleanPhone,
      service_id: input.serviceId || null,
      staff_id: normalizedStaffId,
      branch_id: branchId,
      status: "waiting",
      notes: input.notes?.trim() || null,
    })
    .select("id")
    .single();

  if (error || !inserted) {
    return {
      success: false,
      error: dbErrorMessage("walk-ins.waitlist", error, "The customer could not be added to the waiting list."),
      code: "UNKNOWN",
    };
  }

  revalidateWalkInPaths();

  return {
    success: true,
    message: `${cleanName} added to the waiting list.`,
    data: { id: inserted.id, customerName: cleanName },
  };
}

/**
 * Update a waiting list entry status (notified, cancelled, expired).
 */
export async function updateWaitlistStatusAction(input: {
  tenantId?: string;
  entryId: string;
  status: Extract<WaitlistStatus, "notified" | "cancelled" | "expired">;
}): Promise<WalkInActionResult> {
  return checked("walk-ins.status", waitlistStatusInput, input, setWaitlistStatus);
}

async function setWaitlistStatus(input: z.output<typeof waitlistStatusInput>): Promise<WalkInActionResult> {
  const supabase = await createClient();
  const tenantId = await resolveMerchantTenantId(supabase, input.tenantId);
  if (!tenantId) {
    return { success: false, error: "Authentication required.", code: "AUTH" };
  }

  const { error } = await supabase
    .from("waitlist_entries")
    .update({
      status: input.status,
      ...(input.status === "notified" ? { notified_at: new Date().toISOString() } : {}),
    })
    .eq("tenant_id", tenantId)
    .eq("id", input.entryId);

  if (error) {
    return { success: false, error: dbErrorMessage("walk-ins.status", error, "The waiting list could not be updated."), code: "UNKNOWN" };
  }

  revalidateWalkInPaths();

  return {
    success: true,
    message:
      input.status === "notified"
        ? "Customer marked as notified."
        : input.status === "cancelled"
        ? "Removed customer from waiting list."
        : "Waiting list entry marked as expired.",
  };
}

/**
 * Atomically convert a waiting list entry into a confirmed walk-in appointment.
 */
export async function convertWaitlistEntryAction(input: {
  tenantId?: string;
  waitlistEntryId: string;
  staffId: string;
  startsAt: string;
  endsAt: string;
  notes?: string;
  notifyCustomer?: boolean;
}): Promise<WalkInActionResult<{ appointmentId: string; waitlistEntryId: string }>> {
  return checked("walk-ins.convert", convertEntryInput, input, convertEntry);
}

async function convertEntry(input: z.output<typeof convertEntryInput>): Promise<WalkInActionResult<{ appointmentId: string; waitlistEntryId: string }>> {
  const supabase = await createClient();
  const tenantId = await resolveMerchantTenantId(supabase, input.tenantId);
  if (!tenantId) {
    return { success: false, error: "Authentication required.", code: "AUTH" };
  }

  const rules = await getTenantBookingRules(supabase, tenantId);

  const { data: rows, error } = await supabase.rpc("convert_waitlist_entry_to_appointment", {
    p_tenant_id: tenantId,
    p_waitlist_entry_id: input.waitlistEntryId,
    p_staff_id: input.staffId,
    p_starts_at: input.startsAt,
    p_ends_at: input.endsAt,
    p_notes: input.notes?.trim() || null,
    p_mark_notified: input.notifyCustomer ?? true,
    p_timezone: rules.timezone,
  });

  if (error || !rows?.[0]) {
    const parsed = parseRpcError(error);
    return { success: false, error: parsed.error, code: parsed.code };
  }

  revalidateWalkInPaths();

  return {
    success: true,
    message: "Slot assigned and appointment confirmed.",
    data: {
      appointmentId: rows[0].appointment_id,
      waitlistEntryId: rows[0].waitlist_entry_id,
    },
  };
}