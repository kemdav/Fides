"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { SUSPENDED_MESSAGE } from "@/lib/merchant/tenant-status";
import { dbErrorMessage } from "@/lib/db-errors";
import { bookingSettingsSchema } from "@/lib/validations/booking-settings";
import {
  DEFAULT_BOOKING_SETTINGS,
  type BookingSettingsFormValues,
  type BookingSettingsWorkspaceData,
  type StaffAssignmentMode,
} from "@/types/booking-settings";

export type BookingSettingsActionResult<T = unknown> =
  | { success: true; message: string; data?: T }
  | { success: false; error: string; fieldErrors?: Record<string, string> };

interface TenantBookingSettingsRow {
  tenant_id: string;
  auto_confirm: boolean | null;
  booking_lead_time_minutes: number | null;
  max_advance_days: number | null;
  cancellation_window_hours: number | null;
  reschedule_window_hours: number | null;
  slot_interval_minutes: number | null;
  default_buffer_minutes: number | null;
  staff_assignment_mode: string | null;
  cancellation_policy_notes: string | null;
  time_zone: string | null;
  updated_at: string | null;
  booking_settings_updated_at: string | null;
  booking_settings_updated_by: string | null;
}

interface ResolvedAccess {
  userId: string;
  userName: string;
  userEmail: string;
  role: string;
  canEdit: boolean;
  tenantId: string;
  tenantSlug: string;
  tenantStatus: string;
  businessName: string;
  tenantTimezone: string | null;
}

function normalizeStaffAssignmentMode(value: string | null | undefined): StaffAssignmentMode {
  return value === "specific_staff" ? "specific_staff" : "any_available";
}

function formatRoleLabel(role: string): string {
  switch (role) {
    case "owner":
      return "Business owner";
    case "receptionist":
      return "Receptionist";
    case "staff":
      return "Staff member";
    case "admin":
      return "Administrator";
    default:
      return "Team member";
  }
}

async function loadBookingAccess(
  tenantIdParam?: string
): Promise<
  | { success: true; access: ResolvedAccess; supabase: Awaited<ReturnType<typeof createClient>> }
  | { success: false; error: string }
> {
  const supabase = await createClient();
  // suspended workspaces may still read settings; saving checks the status below
  const member = await resolveTenantAccess(supabase, tenantIdParam, { allowSuspended: true });
  if (!member) {
    return {
      success: false,
      error: "Access denied: you are not a member of this business workspace.",
    };
  }

  const [{ data: { user } }, { data: profile }, { data: tenant }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from("profiles").select("full_name, email").eq("id", member.userId).maybeSingle(),
    supabase.from("tenants").select("id, slug, name, status, timezone").eq("id", member.tenantId).maybeSingle(),
  ]);

  if (!tenant) {
    return { success: false, error: "Business workspace not found." };
  }

  const metadataName = user?.user_metadata?.full_name;
  const userName =
    profile?.full_name?.trim() ||
    (typeof metadataName === "string" ? metadataName.trim() : "") ||
    user?.email ||
    "Merchant user";

  return {
    success: true,
    supabase,
    access: {
      userId: member.userId,
      userName,
      userEmail: user?.email ?? profile?.email ?? "",
      role: formatRoleLabel(member.role),
      canEdit: member.role === "owner",
      tenantId: tenant.id,
      tenantSlug: tenant.slug,
      tenantStatus: tenant.status,
      businessName: tenant.name,
      tenantTimezone: tenant.timezone ?? null,
    },
  };
}

export async function getBookingSettingsAction(
  tenantIdParam?: string
): Promise<BookingSettingsActionResult<BookingSettingsWorkspaceData>> {
  const resolved = await loadBookingAccess(tenantIdParam);
  if (!resolved.success) {
    return { success: false, error: resolved.error };
  }

  const { supabase, access } = resolved;
  const db = supabase;

  const { data: row, error } = await db
    .from("tenant_settings")
    .select(
      [
        "tenant_id",
        "auto_confirm",
        "booking_lead_time_minutes",
        "max_advance_days",
        "cancellation_window_hours",
        "reschedule_window_hours",
        "slot_interval_minutes",
        "default_buffer_minutes",
        "staff_assignment_mode",
        "cancellation_policy_notes",
        "time_zone",
        "updated_at",
        "booking_settings_updated_at",
        "booking_settings_updated_by",
      ].join(", ")
    )
    .eq("tenant_id", access.tenantId)
    .maybeSingle<TenantBookingSettingsRow>();

  if (error) {
    return {
      success: false,
      error: dbErrorMessage("booking-settings.load", error, "Booking settings could not be loaded."),
    };
  }

  let lastSavedByName: string | null = null;
  if (row?.booking_settings_updated_by) {
    const { data: updater } = await supabase
      .from("profiles")
      .select("full_name, email")
      .eq("id", row.booking_settings_updated_by)
      .maybeSingle();
    lastSavedByName = updater?.full_name?.trim() || updater?.email || null;
  }

  const settings: BookingSettingsFormValues = {
    autoConfirm: row?.auto_confirm ?? DEFAULT_BOOKING_SETTINGS.autoConfirm,
    staffAssignmentMode: normalizeStaffAssignmentMode(
      row?.staff_assignment_mode
    ),
    defaultBufferMinutes:
      row?.default_buffer_minutes ?? DEFAULT_BOOKING_SETTINGS.defaultBufferMinutes,
    bookingLeadTimeMinutes:
      row?.booking_lead_time_minutes ??
      DEFAULT_BOOKING_SETTINGS.bookingLeadTimeMinutes,
    maxAdvanceDays:
      row?.max_advance_days ?? DEFAULT_BOOKING_SETTINGS.maxAdvanceDays,
    cancellationWindowHours:
      row?.cancellation_window_hours ??
      DEFAULT_BOOKING_SETTINGS.cancellationWindowHours,
    rescheduleWindowHours:
      row?.reschedule_window_hours ??
      DEFAULT_BOOKING_SETTINGS.rescheduleWindowHours,
    cancellationPolicyNotes: row?.cancellation_policy_notes ?? "",
    slotIntervalMinutes:
      row?.slot_interval_minutes ?? DEFAULT_BOOKING_SETTINGS.slotIntervalMinutes,
  };

  return {
    success: true,
    message: "Booking settings loaded.",
    data: {
      settings,
      meta: {
        tenantId: access.tenantId,
        tenantSlug: access.tenantSlug,
        businessName: access.businessName,
        timeZone:
          row?.time_zone || access.tenantTimezone || "Asia/Manila (UTC+8)",
        canEdit: access.canEdit,
        userRole: access.role,
        userName: access.userName,
        userEmail: access.userEmail,
        lastSavedAt: row?.booking_settings_updated_at ?? row?.updated_at ?? null,
        lastSavedByName,
      },
    },
  };
}

export async function saveBookingSettingsAction(
  tenantIdParam: string | undefined,
  payload: BookingSettingsFormValues
): Promise<
  BookingSettingsActionResult<{
    settings: BookingSettingsFormValues;
    lastSavedAt: string;
    lastSavedByName: string;
  }>
> {
  const resolved = await loadBookingAccess(tenantIdParam);
  if (!resolved.success) {
    return { success: false, error: resolved.error };
  }

  const { supabase, access } = resolved;
  if (!access.canEdit) {
    return {
      success: false,
      error:
        "Access denied: only business owners can modify booking settings.",
    };
  }
  if (access.tenantStatus === "suspended" || access.tenantStatus === "archived") {
    return {
      success: false,
      error: SUSPENDED_MESSAGE,
    };
  }

  const parsed = bookingSettingsSchema.safeParse(payload);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string" && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ?? "Please review the invalid settings.",
      fieldErrors,
    };
  }

  const clean = parsed.data;
  const nowIso = new Date().toISOString();
  const db = supabase;

  const { error } = await db.from("tenant_settings").upsert(
    {
      tenant_id: access.tenantId,
      auto_confirm: clean.autoConfirm,
      staff_assignment_mode: clean.staffAssignmentMode,
      default_buffer_minutes: clean.defaultBufferMinutes,
      booking_lead_time_minutes: clean.bookingLeadTimeMinutes,
      max_advance_days: clean.maxAdvanceDays,
      cancellation_window_hours: clean.cancellationWindowHours,
      reschedule_window_hours: clean.rescheduleWindowHours,
      cancellation_policy_notes: clean.cancellationPolicyNotes || null,
      slot_interval_minutes: clean.slotIntervalMinutes,
      booking_settings_updated_at: nowIso,
      booking_settings_updated_by: access.userId,
    },
    { onConflict: "tenant_id" }
  );

  if (error) {
    return {
      success: false,
      error: dbErrorMessage("booking-settings.save", error, "Booking settings could not be saved."),
    };
  }

  revalidatePath(`/${access.tenantSlug}/dashboard/settings/booking`);

  return {
    success: true,
    message: "Booking settings saved.",
    data: {
      settings: clean,
      lastSavedAt: nowIso,
      lastSavedByName: access.userName,
    },
  };
}