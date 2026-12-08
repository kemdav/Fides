"use server";

import { revalidatePath } from "next/cache";
import { deliverSoon } from "@/features/user-notifications/delivery";
import { canManageBookings } from "@/lib/merchant/workspace-roles";
import { createClient } from "@/lib/supabase/server";
import {
  issueOneTimeQrPass,
  markAppointmentQrPassesUsed,
  revokeOneTimeQrPasses,
} from "@/features/qr-passes/service";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { SUSPENDED_MESSAGE } from "@/lib/merchant/tenant-status";
import { resolveCustomerName } from "@/lib/date-utils";
import {
  getDateKeyInTimezone,
  parseTimeLabelToMinutes,
  zonedDateTimeToUtc,
} from "@/lib/booking/availability";
import {
  hasBufferedIntervalOverlap,
  resolveEffectiveBufferMinutes,
  resolveOnlineBookingStatus,
} from "@/lib/booking/policies";
import { getTenantBookingRules } from "@/lib/booking/queries";
import { bookingInput, statusUpdateInput } from "@/features/appointments/mutation-schema";
import { dbErrorMessage } from "@/lib/db-errors";
import { safely } from "@/lib/safe-action";
import { likeLiteral } from "@/lib/search";
import { firstIssue } from "@/lib/validations/fields";
import { z } from "zod";
import type { Database } from "@/types/database.types";

export type AppointmentStatusEnum = Database["public"]["Enums"]["appointment_status"];
export type BookingSourceEnum = Database["public"]["Enums"]["booking_source"];

export type ActionResult<T = unknown> =
  | { success: true; message: string; data?: T }
  | { success: false; error: string };

async function revalidateTenantDashboard(tenantSlug?: string) {
  deliverSoon();
  if (tenantSlug) {
    revalidatePath(`/${tenantSlug}/dashboard`, "layout");
    revalidatePath(`/${tenantSlug}/dashboard/appointments`, "page");
  }
  revalidatePath("/[slug]/dashboard", "layout");
  revalidatePath("/[slug]/dashboard/appointments", "page");
  revalidatePath("/dashboard", "layout");
  revalidatePath("/appointments", "layout");
}

export async function loadAppointmentDetailsAction(tenantId: string, appointmentId: string) {
  if (!z.uuid().safeParse(tenantId).success || !z.uuid().safeParse(appointmentId).success) return null;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: membership } = await supabase.from("tenant_memberships").select("role, tenants(timezone)")
    .eq("tenant_id", tenantId).eq("profile_id", user.id).maybeSingle();
  if (!canManageBookings(membership?.role)) return null;

  const { data, error } = await supabase.from("appointments").select(`
    id, starts_at, ends_at, status, source, notes, total_cents,
    customers(full_name, phone, email), staff_members(full_name),
    appointment_services(services(name)),
    resource_allocations!resource_allocations_tenant_appointment_fkey(resources(name)),
    payments(amount_cents, status)
  `).eq("tenant_id", tenantId).eq("id", appointmentId).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const paid = data.payments.reduce((sum, payment) => sum + (payment.status === "paid" ? payment.amount_cents : 0), 0);
  return {
    ...data,
    customerName: resolveCustomerName(data.customers, data.notes),
    amountDue: Math.max(0, data.total_cents - paid),
    timezone: membership?.tenants?.timezone || "Asia/Manila",
  };
}

export async function rescheduleAppointmentAction(input: {
  tenantId: string; appointmentId: string; date: string; time: string; expectedStart: string;
}): Promise<ActionResult> {
  const parsed = z.object({
    tenantId: z.uuid(), appointmentId: z.uuid(), date: z.iso.date(),
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), expectedStart: z.iso.datetime({ offset: true }),
  }).safeParse(input);
  if (!parsed.success) return { success: false, error: "Choose a valid date and time." };
  const { tenantId, appointmentId, date, time, expectedStart } = parsed.data;
  const supabase = await createClient();
  const access = await resolveTenantAccess(supabase, tenantId);
  if (!access) {
    return { success: false, error: "You cannot modify appointments for this business right now." };
  }
  const { error } = await supabase.rpc("reschedule_appointment", {
    p_tenant_id: tenantId, p_appointment_id: appointmentId, p_date: date,
    p_time: time, p_expected_start: expectedStart,
  });
  if (error) return { success: false, error: dbErrorMessage("appointments.reschedule", error, "The appointment could not be rescheduled.") };
  const { data: tenant } = await supabase.from("tenants").select("slug").eq("id", tenantId).maybeSingle();
  await revalidateTenantDashboard(tenant?.slug);
  return { success: true, message: "Appointment rescheduled." };
}

/**
 * Action: Updates an appointment's status in Supabase (QA #3).
 */
export async function updateAppointmentStatusAction(input: {
  appointmentId: string;
  newStatus: string;
  reason?: string;
  tenantIdParam?: string;
  expectedStatus?: AppointmentStatusEnum;
}): Promise<ActionResult> {
  const parsed = statusUpdateInput.safeParse(input);
  if (!parsed.success) return { success: false, error: firstIssue(parsed.error) };
  return safely<ActionResult>("appointments.status", { success: false, error: "The appointment could not be updated. Please try again." }, () =>
    updateStatus(parsed.data, input.newStatus)
  );
}

async function updateStatus(
  { appointmentId, newStatus: dbStatus, reason, tenantIdParam, expectedStatus }: z.output<typeof statusUpdateInput>,
  label: string
): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Authentication required." };
  }

  const access = await resolveTenantAccess(supabase, tenantIdParam);
  if (!access) {
    return { success: false, error: "Access Denied: You do not have permissions for this business." };
  }
  const targetTenantId = access.tenantId;
  const { data: membership } = await supabase.from("tenant_memberships").select("role")
    .eq("tenant_id", targetTenantId).eq("profile_id", user.id).maybeSingle();
  if (!canManageBookings(membership?.role)) return { success: false, error: "You do not have permission to manage bookings in this workspace." };
  const { data: tenant } = await supabase.from("tenants").select("slug").eq("id", targetTenantId).maybeSingle();

  const updatePayload: Database["public"]["Tables"]["appointments"]["Update"] = {
    status: dbStatus,
    ...(dbStatus === "cancelled"
      ? {
          cancelled_at: new Date().toISOString(),
          cancellation_reason: reason ?? "Cancelled by staff",
        }
      : {}),
  };

  let query = supabase.from("appointments").update(updatePayload).eq("id", appointmentId);
  query = query.eq("tenant_id", targetTenantId);
  if (expectedStatus) query = query.eq("status", expectedStatus);

  const { data: updated, error } = await query.select("id, ends_at").maybeSingle();

  if (error) {
    return { success: false, error: dbErrorMessage("appointments.status", error, "The appointment could not be updated. Please try again.") };
  }
  if (!updated) return { success: false, error: expectedStatus ? "This appointment changed. Reopen its details and try again." : "Appointment not found." };

  if (dbStatus === "confirmed") {
    await issueOneTimeQrPass(targetTenantId, updated.id, updated.ends_at);
  } else if (dbStatus === "checked_in") {
    await markAppointmentQrPassesUsed(supabase, targetTenantId, updated.id);
  } else if (dbStatus === "cancelled" || dbStatus === "no_show") {
    await revokeOneTimeQrPasses(targetTenantId, updated.id);
  }

  await revalidateTenantDashboard(tenant?.slug);

  return { success: true, message: `Appointment status updated to ${label}.` };
}

/**
 * Action: Creates and persists a new appointment booking to Supabase (QA #4).
 */
export async function createAppointmentBookingAction(input: {
  customerName: string;
  /** an existing customer chosen from the search */
  customerId?: string;
  customerEmail?: string;
  customerPhone?: string;
  serviceName?: string;
  staffName?: string;
  serviceId?: string;
  staffId?: string;
  date?: string;
  time?: string;
  source?: BookingSourceEnum;
  notes?: string;
  branchId?: string;
  tenantIdParam?: string;
}): Promise<ActionResult<CreatedBooking>> {
  const parsed = bookingInput.safeParse(input);
  if (!parsed.success) return { success: false, error: firstIssue(parsed.error) };
  return safely<ActionResult<CreatedBooking>>("appointments.create", { success: false, error: "The appointment could not be booked. Please try again." }, () =>
    createBooking(parsed.data)
  );
}

type CreatedBooking = {
  id: string;
  starts_at: string;
  status: AppointmentStatusEnum;
  customerName: string;
  serviceName: string;
  staffName: string;
};

async function createBooking({
  customerName,
  customerId: customerIdParam,
  customerEmail,
  customerPhone,
  serviceName,
  staffName,
  serviceId: serviceIdParam,
  staffId: staffIdParam,
  date,
  time,
  // staff enter these. "online" is for customers booking themselves, which the plan can limit
  source,
  notes,
  branchId,
  tenantIdParam,
}: z.output<typeof bookingInput>): Promise<ActionResult<CreatedBooking>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Authentication required to book appointments." };
  }

  // 1. Resolve tenant
  let tenantId = tenantIdParam;

  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id, role")
    .eq("id", user.id)
    .single();

  if (!tenantId) {
    tenantId = profile?.tenant_id ?? undefined;
  }

  if (!tenantId) {
    return { success: false, error: "No active business tenant found." };
  }

  // Verify membership permissions
  const { data: membership } = await supabase
    .from("tenant_memberships")
    .select("role")
    .eq("tenant_id", tenantId)
    .eq("profile_id", user.id)
    .maybeSingle();

  const isAllowed = canManageBookings(membership?.role);

  if (!isAllowed) {
    return { success: false, error: "Access Denied: You do not have permissions for this business." };
  }

  const { data: tenant } = await supabase
    .from("tenants")
    .select("slug, status")
    .eq("id", tenantId)
    .single();
  if (tenant?.status === "suspended" || tenant?.status === "archived") {
    return { success: false, error: SUSPENDED_MESSAGE };
  }
  const tenantSlug: string | undefined = tenant?.slug;
  const rules = await getTenantBookingRules(supabase, tenantId);

  const cleanCustomerName = customerName;

  // 2. Resolve or insert customer in public.customers
  let customerId: string | null = null;
  const lookup = supabase.from("customers").select("id").eq("tenant_id", tenantId);
  const { data: existingCustomer } = await (customerIdParam ? lookup.eq("id", customerIdParam) : lookup.eq("full_name", cleanCustomerName))
    .limit(1)
    .maybeSingle();
  // a chosen record must belong to this business. never replace it with a new one
  if (customerIdParam && !existingCustomer) {
    return { success: false, error: "That customer is no longer available. Search again." };
  }

  if (existingCustomer) {
    customerId = existingCustomer.id;
  } else {
    const { data: newCustomer, error: custErr } = await supabase
      .from("customers")
      .insert({
        tenant_id: tenantId,
        full_name: cleanCustomerName,
        email: customerEmail?.trim() || null,
        phone: customerPhone?.trim() || null,
      })
      .select("id")
      .single();

    if (custErr || !newCustomer) {
      return { success: false, error: dbErrorMessage("appointments.customer", custErr, "The customer could not be saved. Search for an existing record instead.") };
    }
    customerId = newCustomer.id;
  }

  // 3. Resolve service details first (to enforce staff eligibility & buffer)
  const cleanServiceName = serviceName?.trim() || "Signature haircut";
  let serviceId: string | null = serviceIdParam || null;
  let servicePriceCents = 150000; // ₱1,500 default
  let serviceDurationMinutes = 60;
  let serviceBufferMinutes = 0;
  let resolvedServiceName = cleanServiceName;

  if (serviceId) {
    const { data: svc } = await supabase
      .from("services")
      .select("id, name, price_cents, duration_minutes, buffer_minutes")
      .eq("tenant_id", tenantId)
      .eq("id", serviceId)
      .maybeSingle();

    if (!svc) return { success: false, error: "Selected service not found." };
    resolvedServiceName = svc.name;
    servicePriceCents = svc.price_cents ?? 150000;
    serviceDurationMinutes = svc.duration_minutes ?? 60;
    serviceBufferMinutes = svc.buffer_minutes ?? 0;
  } else {
    const { data: matchedService } = await supabase
      .from("services")
      .select("id, name, price_cents, duration_minutes, buffer_minutes")
      .eq("tenant_id", tenantId)
      .ilike("name", `%${likeLiteral(cleanServiceName)}%`)
      .limit(1)
      .maybeSingle();

    if (matchedService) {
      serviceId = matchedService.id;
      resolvedServiceName = matchedService.name;
      servicePriceCents = matchedService.price_cents ?? 150000;
      serviceDurationMinutes = matchedService.duration_minutes ?? 60;
      serviceBufferMinutes = matchedService.buffer_minutes ?? 0;
    }
  }

  // 4. Calculate start/end in tenant timezone & effective cleanup buffer before staff resolution
  const bookingDateStr = date || getDateKeyInTimezone(new Date(), rules.timezone);
  const bookingTimeStr = time || "10:00 AM";
  const parsedTimeMinutes = parseTimeLabelToMinutes(bookingTimeStr) ?? 10 * 60;
  const startsAtDate = zonedDateTimeToUtc(
    bookingDateStr,
    parsedTimeMinutes,
    rules.timezone
  );
  const startsAt = startsAtDate.toISOString();
  const endsAtDate = new Date(startsAtDate.getTime() + serviceDurationMinutes * 60 * 1000);
  const endsAt = endsAtDate.toISOString();

  const effectiveBufferMinutes = resolveEffectiveBufferMinutes(
    serviceBufferMinutes,
    rules.defaultBufferMinutes
  );
  const bufferMs = effectiveBufferMinutes * 60_000;
  const paddedStartIso = new Date(startsAtDate.getTime() - bufferMs).toISOString();
  const paddedEndIso = new Date(endsAtDate.getTime() + bufferMs).toISOString();

  // 5. Fetch staff_service_skills and active buffered schedule conflicts
  let eligibleStaffIds: string[] = [];
  if (serviceId) {
    const { data: skills } = await supabase
      .from("staff_service_skills")
      .select("staff_id")
      .eq("tenant_id", tenantId)
      .eq("service_id", serviceId);

    eligibleStaffIds = (skills || []).map((s) => s.staff_id);
  }

  const [{ data: activeAppts }, { data: approvedLeaves }] = await Promise.all([
    supabase
      .from("appointments")
      .select("staff_id, starts_at, ends_at, appointment_services(staff_id)")
      .eq("tenant_id", tenantId)
      .in("status", ["pending_approval", "confirmed", "checked_in", "in_service"])
      .gt("ends_at", paddedStartIso)
      .lt("starts_at", paddedEndIso),
    supabase
      .from("leaves")
      .select("staff_id")
      .eq("tenant_id", tenantId)
      .eq("approved", true)
      .lte("starts_on", bookingDateStr)
      .gte("ends_on", bookingDateStr),
  ]);

  const onLeaveIds = new Set((approvedLeaves ?? []).map((leave) => leave.staff_id));
  const candidateStartMs = startsAtDate.getTime();
  const candidateEndMs = endsAtDate.getTime();

  const staffHasConflict = (candidateStaffId: string): boolean => {
    if (onLeaveIds.has(candidateStaffId)) return true;
    return (activeAppts ?? []).some((appt) => {
      const assignedToCandidate =
        appt.staff_id === candidateStaffId ||
        (appt.appointment_services ?? []).some(
          (line) => line.staff_id === candidateStaffId
        );
      if (!assignedToCandidate) return false;
      return hasBufferedIntervalOverlap(
        candidateStartMs,
        candidateEndMs,
        Date.parse(appt.starts_at),
        Date.parse(appt.ends_at),
        effectiveBufferMinutes
      );
    });
  };

  // 6. Resolve staff_id enforcing staff_assignment_mode, eligibility, and buffer
  let staffId: string | null = null;
  let resolvedStaffName: string | null = null;
  const cleanStaffName = staffName?.trim();
  const isSpecificStaff = Boolean(
    staffIdParam || (cleanStaffName && cleanStaffName !== "Any available")
  );

  if (isSpecificStaff) {
    let matchedStaff: { id: string; full_name: string } | null = null;

    if (staffIdParam) {
      const { data: sm } = await supabase
        .from("staff_members")
        .select("id, full_name")
        .eq("tenant_id", tenantId)
        .eq("id", staffIdParam)
        .maybeSingle();
      matchedStaff = sm;
    } else if (cleanStaffName && cleanStaffName !== "Any available") {
      const { data: sm } = await supabase
        .from("staff_members")
        .select("id, full_name")
        .eq("tenant_id", tenantId)
        .ilike("full_name", `%${likeLiteral(cleanStaffName)}%`)
        .limit(1)
        .maybeSingle();
      matchedStaff = sm;
    }

    if (!matchedStaff) {
      return { success: false, error: "Selected staff member not found." };
    }

    if (eligibleStaffIds.length > 0 && !eligibleStaffIds.includes(matchedStaff.id)) {
      return {
        success: false,
        error: "Selected staff member is not eligible for this service.",
      };
    }

    if (staffHasConflict(matchedStaff.id)) {
      return {
        success: false,
        error: `${matchedStaff.full_name} has a scheduling conflict (including ${effectiveBufferMinutes}-min buffer) or leave at that booking time.`,
      };
    }

    staffId = matchedStaff.id;
    resolvedStaffName = matchedStaff.full_name;
  } else {
    const candidateStaffQuery = supabase
      .from("staff_members")
      .select("id, full_name")
      .eq("tenant_id", tenantId)
      .eq("active", true)
      .order("sort_order", { ascending: true })
      .order("full_name", { ascending: true });

    const { data: candidatePool } =
      eligibleStaffIds.length > 0
        ? await candidateStaffQuery.in("id", eligibleStaffIds)
        : await candidateStaffQuery;

    const candidates = candidatePool ?? [];
    if (rules.staffAssignmentMode === "specific_staff" && candidates.length > 0) {
      return {
        success: false,
        error: "Please select a specific staff member for this service (required by booking settings).",
      };
    }

    const freeStaff = candidates.find((candidate) => !staffHasConflict(candidate.id));
    if (freeStaff) {
      staffId = freeStaff.id;
      resolvedStaffName = freeStaff.full_name;
    } else if (candidates.length > 0) {
      return {
        success: false,
        error: "All eligible staff have an overlapping booking (including cleanup buffer) at that time.",
      };
    } else {
      const { data: newStaff } = await supabase
        .from("staff_members")
        .insert({
          tenant_id: tenantId,
          full_name: cleanStaffName || "Lead Specialist",
          active: true,
        })
        .select("id, full_name")
        .single();
      staffId = newStaff?.id ?? null;
      resolvedStaffName = newStaff?.full_name ?? "Lead Specialist";
    }
  }

  if (!staffId) {
    return { success: false, error: "Could not assign a staff member for this booking." };
  }

  // 7. Insert into public.appointments honoring auto_confirm for online source & tenant timezone
  const resolvedSource: BookingSourceEnum = source;
  const initialStatus: AppointmentStatusEnum =
    resolvedSource === "online"
      ? resolveOnlineBookingStatus(rules.autoConfirm)
      : "confirmed";

  const { data: apptRow, error: apptErr } = await supabase
    .from("appointments")
    .insert({
      tenant_id: tenantId,
      customer_id: customerId,
      staff_id: staffId,
      starts_at: startsAt,
      ends_at: endsAt,
      timezone: rules.timezone,
      status: initialStatus,
      source: resolvedSource,
      total_cents: servicePriceCents,
      notes: notes || null,
      created_by: user.id,
      ...(branchId ? { branch_id: branchId } : {}),
    })
    .select("id, starts_at, status")
    .single();

  if (apptErr || !apptRow) {
    return { success: false, error: dbErrorMessage("appointments.create", apptErr, "The appointment could not be booked. Please try again.") };
  }

  // 7. Insert appointment_services line item if service was identified
  if (serviceId) {
    const { error: lineError } = await supabase.from("appointment_services").insert({
      tenant_id: tenantId,
      appointment_id: apptRow.id,
      service_id: serviceId,
      staff_id: staffId,
      price_cents: servicePriceCents,
      duration_minutes: serviceDurationMinutes,
    });
    if (lineError) {
      // a booking without its service is worse than none
      await supabase.from("appointments").delete().eq("tenant_id", tenantId).eq("id", apptRow.id);
      return { success: false, error: dbErrorMessage("appointments.service-line", lineError, "The appointment could not be booked. Please try again.") };
    }
  }

  await revalidateTenantDashboard(tenantSlug);

  return {
    success: true,
    message: `Appointment booked for ${cleanCustomerName}.`,
    data: {
      id: apptRow.id,
      starts_at: apptRow.starts_at,
      status: apptRow.status,
      customerName: cleanCustomerName,
      serviceName: resolvedServiceName,
      staffName: resolvedStaffName || cleanStaffName || "Specialist",
    },
  };
}
