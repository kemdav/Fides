"use server";

import { revalidatePath } from "next/cache";
import { canManageBookings, workspaceRoleFromLabel } from "@/lib/merchant/workspace-roles";
import { createClient } from "@/lib/supabase/server";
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
import {
  buildAppointmentServiceInsertRows,
  resolveBookingCatalogSelection,
} from "@/lib/booking/pricing";
import {
  getTenantBookingRules,
  loadActiveBookingCatalog,
} from "@/lib/booking/queries";
import { createDashboardAppointmentInputSchema } from "@/lib/validations/booking";
import { z } from "zod";
import type { Database } from "@/types/database.types";

export type AppointmentStatusEnum = Database["public"]["Enums"]["appointment_status"];
export type BookingSourceEnum = Database["public"]["Enums"]["booking_source"];

export type ActionResult<T = unknown> =
  | { success: true; message: string; data?: T }
  | { success: false; error: string };

function mapUiStatusToDb(status: string): AppointmentStatusEnum {
  const s = status.trim().toLowerCase();
  if (s === "confirmed") return "confirmed";
  if (s === "check in" || s === "checked in" || s === "checked_in") return "checked_in";
  if (s === "pending approval" || s === "pending" || s === "pending_approval") return "pending_approval";
  if (s === "in service" || s === "in_service") return "in_service";
  if (s === "completed") return "completed";
  if (s === "cancelled" || s === "canceled") return "cancelled";
  if (s === "rejected") return "rejected";
  if (s === "no show" || s === "no_show") return "no_show";
  return "confirmed";
}

async function revalidateTenantDashboard(tenantSlug?: string) {
  if (tenantSlug) {
    revalidatePath(`/${tenantSlug}/dashboard`, "layout");
    revalidatePath(`/${tenantSlug}/dashboard/appointments`, "page");
    revalidatePath(`/${tenantSlug}/dashboard/reports`, "page");
    revalidatePath(`/${tenantSlug}/dashboard/reports/bir`, "page");
  }
  revalidatePath("/[slug]/dashboard", "layout");
  revalidatePath("/[slug]/dashboard/appointments", "page");
  revalidatePath("/[slug]/dashboard/reports", "page");
  revalidatePath("/[slug]/dashboard/reports/bir", "page");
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
    appointment_services(line_type, item_name, price_cents, duration_minutes, services(name), packages(name), service_addons(name)),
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
  if (error) return { success: false, error: error.code === "P0001" ? error.message : "The appointment could not be rescheduled." };
  const { data: tenant } = await supabase.from("tenants").select("slug").eq("id", tenantId).maybeSingle();
  await revalidateTenantDashboard(tenant?.slug);
  return { success: true, message: "Appointment rescheduled." };
}

/**
 * Action: Updates an appointment's status in Supabase (QA #3).
 */
export async function updateAppointmentStatusAction({
  appointmentId,
  newStatus,
  reason,
  tenantIdParam,
  expectedStatus,
}: {
  appointmentId: string;
  newStatus: string;
  reason?: string;
  tenantIdParam?: string;
  expectedStatus?: AppointmentStatusEnum;
}): Promise<ActionResult> {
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

  const dbStatus = mapUiStatusToDb(newStatus);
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

  const { data: updated, error } = await query.select("id").maybeSingle();

  if (error) {
    return { success: false, error: "The appointment could not be updated. Please try again." };
  }
  if (!updated) return { success: false, error: expectedStatus ? "This appointment changed. Reopen its details and try again." : "Appointment not found." };

  await revalidateTenantDashboard(tenant?.slug);

  return { success: true, message: `Appointment status updated to ${newStatus}.` };
}

/**
 * Action: Creates and persists a new appointment booking to Supabase (QA #4).
 */
export async function createAppointmentBookingAction(rawInput: {
  customerName: string;
  /** an existing customer chosen from the search */
  customerId?: string;
  customerEmail?: string;
  customerPhone?: string;
  serviceName?: string;
  staffName?: string;
  serviceId?: string;
  serviceIds?: string[];
  packageIds?: string[];
  addonIds?: string[];
  staffId?: string;
  date?: string;
  time?: string;
  // staff enter these. "online" is for customers booking themselves, which the plan can limit
  source?: BookingSourceEnum;
  notes?: string;
  branchId?: string;
  tenantIdParam?: string;
}): Promise<
  ActionResult<{
    id: string;
    starts_at: string;
    status: AppointmentStatusEnum;
    customerName: string;
    serviceName: string;
    staffName: string;
  }>
> {
  const parsed = createDashboardAppointmentInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid booking details.",
    };
  }

  const input = parsed.data;
  const supabase = await createClient();
  const access = await resolveTenantAccess(supabase, input.tenantIdParam);
  if (!access) {
    return {
      success: false,
      error: "Access Denied: You do not have permissions for this business.",
    };
  }

  if (!canManageBookings(workspaceRoleFromLabel(access.role))) {
    return {
      success: false,
      error: "Access Denied: You do not have permissions for this business.",
    };
  }

  const tenantId = access.tenantId;
  const [{ data: tenant }, rules, catalog] = await Promise.all([
    supabase.from("tenants").select("slug, status").eq("id", tenantId).single(),
    getTenantBookingRules(supabase, tenantId),
    loadActiveBookingCatalog(supabase, tenantId),
  ]);
  if (tenant?.status === "suspended" || tenant?.status === "archived") {
    return { success: false, error: SUSPENDED_MESSAGE };
  }
  const tenantSlug: string | undefined = tenant?.slug;

  const cleanCustomerName = input.customerName.trim();
  if (!cleanCustomerName) {
    return { success: false, error: "Customer name is required." };
  }

  // 2. Resolve or insert customer in public.customers
  let customerId: string | null = null;
  const lookup = supabase.from("customers").select("id").eq("tenant_id", tenantId);
  const { data: existingCustomer } = await (input.customerId
    ? lookup.eq("id", input.customerId)
    : lookup.eq("full_name", cleanCustomerName))
    .limit(1)
    .maybeSingle();
  // a chosen record must belong to this business. never replace it with a new one
  if (input.customerId && !existingCustomer) {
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
        email: input.customerEmail || null,
        phone: input.customerPhone?.trim() || null,
      })
      .select("id")
      .single();

    if (!custErr && newCustomer) {
      customerId = newCustomer.id;
    }
  }

  // 3. Resolve authoritative catalog selection (services, packages, add-ons)
  let requestedServiceIds = input.serviceIds;
  let requestedPackageIds = input.packageIds;

  if (requestedServiceIds.length === 0 && requestedPackageIds.length === 0 && input.serviceName) {
    const needle = input.serviceName.trim().toLowerCase();
    const matchedService = catalog.services.find(
      (s) => s.name.toLowerCase().includes(needle)
    );
    if (matchedService) {
      requestedServiceIds = [matchedService.id];
    } else {
      const matchedPackage = catalog.packages.find(
        (p) => p.name.toLowerCase().includes(needle)
      );
      if (matchedPackage) {
        requestedPackageIds = [matchedPackage.id];
      }
    }
  }

  const selection = resolveBookingCatalogSelection(catalog, {
    serviceIds: requestedServiceIds,
    packageIds: requestedPackageIds,
    addonIds: input.addonIds,
  });

  if (!selection.ok) {
    return { success: false, error: selection.message };
  }

  const resolved = selection.data;
  const resolvedServiceName =
    resolved.lineItems.map((line) => line.itemName).join(", ") || "Scheduled service";

  // 4. Calculate start/end in tenant timezone & effective cleanup buffer before staff resolution
  const bookingDateStr = input.date || getDateKeyInTimezone(new Date(), rules.timezone);
  const bookingTimeStr = input.time || "10:00 AM";
  const parsedTimeMinutes = parseTimeLabelToMinutes(bookingTimeStr) ?? 10 * 60;
  const startsAtDate = zonedDateTimeToUtc(
    bookingDateStr,
    parsedTimeMinutes,
    rules.timezone
  );
  const startsAt = startsAtDate.toISOString();
  const endsAtDate = new Date(
    startsAtDate.getTime() + resolved.totalDurationMinutes * 60 * 1000
  );
  const endsAt = endsAtDate.toISOString();

  const effectiveBufferMinutes = resolveEffectiveBufferMinutes(
    resolved.maxServiceBufferMinutes,
    rules.defaultBufferMinutes
  );
  const bufferMs = effectiveBufferMinutes * 60_000;
  const paddedStartIso = new Date(startsAtDate.getTime() - bufferMs).toISOString();
  const paddedEndIso = new Date(endsAtDate.getTime() + bufferMs).toISOString();

  // 5. Compute staff eligibility across all selected & bundled services
  const requiredStaffRequirements = [
    ...resolved.selectedServices.map((service) => service.eligibleStaffIds),
    ...resolved.selectedPackages.flatMap((pkg) =>
      pkg.bundledServices.map((item) => item.eligibleStaffIds)
    ),
  ];
  const isStaffEligibleForSelection = (candidateId: string): boolean =>
    requiredStaffRequirements.every(
      (allowed) => allowed.length === 0 || allowed.includes(candidateId)
    );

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
  const cleanStaffName = input.staffName?.trim();
  const specificStaffId = input.staffId && input.staffId !== "any" ? input.staffId : undefined;
  const isSpecificStaff = Boolean(
    specificStaffId || (cleanStaffName && cleanStaffName !== "Any available")
  );

  if (isSpecificStaff) {
    let matchedStaff: { id: string; full_name: string } | null = null;

    if (specificStaffId) {
      const { data: sm } = await supabase
        .from("staff_members")
        .select("id, full_name")
        .eq("tenant_id", tenantId)
        .eq("id", specificStaffId)
        .eq("active", true)
        .maybeSingle();
      matchedStaff = sm;
    } else if (cleanStaffName && cleanStaffName !== "Any available") {
      const { data: sm } = await supabase
        .from("staff_members")
        .select("id, full_name")
        .eq("tenant_id", tenantId)
        .eq("active", true)
        .ilike("full_name", `%${cleanStaffName}%`)
        .limit(1)
        .maybeSingle();
      matchedStaff = sm;
    }

    if (!matchedStaff) {
      return { success: false, error: "Selected staff member not found." };
    }

    if (!isStaffEligibleForSelection(matchedStaff.id)) {
      return {
        success: false,
        error: "Selected staff member is not eligible for this selection.",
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
    const { data: candidatePool } = await supabase
      .from("staff_members")
      .select("id, full_name")
      .eq("tenant_id", tenantId)
      .eq("active", true)
      .order("sort_order", { ascending: true })
      .order("full_name", { ascending: true });

    const candidates = (candidatePool ?? []).filter((member) =>
      isStaffEligibleForSelection(member.id)
    );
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
    } else {
      return {
        success: false,
        error:
          candidates.length > 0
            ? "All eligible staff have an overlapping booking (including cleanup buffer) at that time."
            : "No eligible active staff members are configured for this selection.",
      };
    }
  }

  // 7. Insert into public.appointments & persist normalized appointment_services lines
  const resolvedSource: BookingSourceEnum = input.source || "phone";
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
      total_cents: resolved.totalPriceCents,
      notes: input.notes || null,
      created_by: access.userId,
      ...(input.branchId ? { branch_id: input.branchId } : {}),
    })
    .select("id, starts_at, status")
    .single();

  if (apptErr || !apptRow) {
    return {
      success: false,
      error: "Failed to create appointment. Please check your selection and try again.",
    };
  }

  const lineRows = buildAppointmentServiceInsertRows({
    tenantId,
    appointmentId: apptRow.id,
    lineItems: resolved.lineItems,
    fallbackStaffId: staffId,
  });

  if (lineRows.length > 0) {
    const { error: lineErr } = await supabase
      .from("appointment_services")
      .insert(lineRows);
    if (lineErr) {
      await supabase
        .from("appointments")
        .delete()
        .eq("id", apptRow.id)
        .eq("tenant_id", tenantId);
      return {
        success: false,
        error: "Failed to save appointment line items. Please try again.",
      };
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

/**
 * Action: Adds a customer or walk-in to the tenant waitlist (public.waitlist_entries).
 */
export async function addToWaitlistAction({
  customerName,
  customerPhone,
  serviceName,
  staffName,
  notes,
  tenantIdParam,
}: {
  customerName: string;
  customerPhone?: string;
  serviceName?: string;
  staffName?: string;
  notes?: string;
  tenantIdParam?: string;
}): Promise<ActionResult<{ id: string; joined_at: string; status: string }>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Authentication required." };
  }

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
    return { success: false, error: "No active tenant found." };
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
    return { success: false, error: "Access Denied: Insufficient permissions for this business." };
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

  const cleanCustomerName = customerName?.trim();
  if (!cleanCustomerName) {
    return { success: false, error: "Customer name is required." };
  }

  // Resolve service if provided
  let serviceId: string | null = null;
  if (serviceName?.trim()) {
    const { data: matchedService } = await supabase
      .from("services")
      .select("id")
      .eq("tenant_id", tenantId)
      .ilike("name", `%${serviceName.trim()}%`)
      .limit(1)
      .maybeSingle();
    serviceId = matchedService?.id ?? null;
  }

  // Resolve staff if provided
  let staffId: string | null = null;
  if (staffName?.trim() && staffName !== "Any available") {
    const { data: matchedStaff } = await supabase
      .from("staff_members")
      .select("id")
      .eq("tenant_id", tenantId)
      .ilike("full_name", `%${staffName.trim()}%`)
      .limit(1)
      .maybeSingle();
    staffId = matchedStaff?.id ?? null;
  }

  const { data: entry, error: entryErr } = await supabase
    .from("waitlist_entries")
    .insert({
      tenant_id: tenantId,
      guest_name: cleanCustomerName,
      guest_phone: customerPhone?.trim() || null,
      service_id: serviceId,
      staff_id: staffId,
      notes: notes?.trim() || null,
      status: "waiting",
    })
    .select("id, joined_at, status")
    .single();

  if (entryErr || !entry) {
    return { success: false, error: `Failed to add to waitlist: ${entryErr?.message}` };
  }

  await revalidateTenantDashboard(tenantSlug);

  return {
    success: true,
    message: `${cleanCustomerName} added to waitlist.`,
    data: {
      id: entry.id,
      joined_at: entry.joined_at,
      status: entry.status,
    },
  };
}
