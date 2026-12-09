"use server";

import { updateAppointmentStatusAction } from "@/app/actions/appointments";
import type { ActionResult } from "@/app/actions/appointments";
import { createClient } from "@/lib/supabase/server";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { checkInSchema, invalidCheckInCodeMessage } from "@/features/check-in/schema";
import { redeemCheckInPass, resolveCheckInTarget } from "@/features/qr-passes/service";

// ── Types ────────────────────────────────────────────────────────────────────

export interface AppointmentPreview {
  id: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  serviceName: string;
  staffName: string;
  startsAt: string;
  endsAt: string;
  durationMinutes: number;
  amountDue: number;
  source: string;
  status: string;
}

// ── Step 1: verify code and return appointment details ───────────────────────

export async function verifyCheckInCodeAction(input: {
  tenantId: string;
  code: string;
}): Promise<ActionResult<AppointmentPreview>> {
  const parsed = checkInSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: invalidCheckInCodeMessage };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Authentication required." };

  const access = await resolveTenantAccess(supabase, parsed.data.tenantId);
  if (!access) return { success: false, error: "Access denied." };

  let targetAppointmentId = parsed.data.code;
  try {
    const resolved = await resolveCheckInTarget(supabase, access.tenantId, parsed.data.code);
    if (!resolved.ok) {
      return { success: false, error: resolved.message };
    }
    targetAppointmentId = resolved.appointmentId;
  } catch {
    return { success: false, error: "Could not verify the check-in code. Try again." };
  }

  const { data: appointment, error: fetchError } = await supabase
    .from("appointments")
    .select("id, status, starts_at, ends_at, total_cents, source, customer_id, staff_id")
    .eq("id", targetAppointmentId)
    .eq("tenant_id", access.tenantId)
    .maybeSingle();

  if (fetchError) {
    return { success: false, error: "Could not verify the check-in code. Try again." };
  }
  if (!appointment) {
    return {
      success: false,
      error: "No appointment matches this check-in code in this workspace. Check the code and try again.",
    };
  }

  if (appointment.status !== "confirmed") {
    const label =
      appointment.status === "checked_in"
        ? "already checked in"
        : appointment.status === "completed"
          ? "already completed"
          : appointment.status === "cancelled"
            ? "cancelled"
            : appointment.status === "no_show"
            ? "marked as no-show"
            : appointment.status.replaceAll("_", " ");
    return {
      success: false,
      error: `This appointment is ${label}. Only confirmed appointments can be checked in.`,
    };
  }

  // fetch related data in parallel
  const [customerResult, staffResult, svcResult] = await Promise.all([
    appointment.customer_id
      ? supabase
          .from("customers")
          .select("full_name, phone, email")
          .eq("id", appointment.customer_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from("staff_members")
      .select("full_name")
      .eq("id", appointment.staff_id)
      .maybeSingle(),
    supabase
      .from("appointment_services")
      .select("service_id, item_name, services(name), packages(name), service_addons(name)")
      .eq("appointment_id", appointment.id)
      .eq("tenant_id", access.tenantId),
  ]);

  const customerName = customerResult.data?.full_name ?? "Walk-in";
  const customerPhone = customerResult.data?.phone ?? "";
  const customerEmail = customerResult.data?.email ?? "";
  const staffName = staffResult.data?.full_name ?? "Unassigned";
  const durationMinutes = Math.round(
    (Date.parse(appointment.ends_at) - Date.parse(appointment.starts_at)) / 60_000,
  );

  // resolve service, package, and add-on names
  const names = (svcResult.data ?? [])
    .map((r) => {
      if (r.item_name?.trim()) return r.item_name.trim();
      const svc = Array.isArray(r.services) ? r.services[0] : r.services;
      if (svc?.name?.trim()) return svc.name.trim();
      const pkg = Array.isArray(r.packages) ? r.packages[0] : r.packages;
      if (pkg?.name?.trim()) return pkg.name.trim();
      const addon = Array.isArray(r.service_addons) ? r.service_addons[0] : r.service_addons;
      if (addon?.name?.trim()) return addon.name.trim();
      return null;
    })
    .filter((name): name is string => Boolean(name));
  const serviceName = names.length > 0 ? names.join(", ") : "No service listed";

  return {
    success: true,
    message: "Appointment found.",
    data: {
      id: appointment.id,
      customerName,
      customerPhone,
      customerEmail,
      serviceName,
      staffName,
      startsAt: appointment.starts_at,
      endsAt: appointment.ends_at,
      durationMinutes,
      amountDue: appointment.total_cents,
      source: appointment.source,
      status: appointment.status,
    },
  };
}

// ── Step 2: confirm check-in ─────────────────────────────────────────────────

export async function checkInAppointmentAction(
  input: unknown,
): Promise<ActionResult> {
  const parsed = checkInSchema.safeParse(input);
  if (!parsed.success)
    return {
      success: false,
      error: invalidCheckInCodeMessage,
    };

  const supabase = await createClient();
  const access = await resolveTenantAccess(supabase, parsed.data.tenantId);
  if (!access) return { success: false, error: "Access denied." };

  let targetAppointmentId = parsed.data.code;
  let passId: string | null = null;
  try {
    const resolved = await resolveCheckInTarget(supabase, access.tenantId, parsed.data.code);
    if (!resolved.ok) return { success: false, error: resolved.message };
    targetAppointmentId = resolved.appointmentId;
    passId = resolved.passId;
  } catch {
    return { success: false, error: "Could not verify the check-in code. Try again." };
  }

  const result = await updateAppointmentStatusAction({
    appointmentId: targetAppointmentId,
    tenantIdParam: parsed.data.tenantId,
    newStatus: "Check In",
    expectedStatus: "confirmed",
  });

  if (result.success && passId) {
    await redeemCheckInPass(supabase, access.tenantId, passId).catch(() => false);
  }

  return result.success
    ? { success: true, message: "Appointment checked in successfully." }
    : {
        success: false,
        error:
          "Check-in failed. Verify that the code is for a confirmed appointment in this workspace.",
      };
}
