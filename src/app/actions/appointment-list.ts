"use server";

// thin entry points for the paged appointment list and the calendar
import { appointmentCalendarInput, appointmentPageInput } from "@/features/appointments/schema";
import type { AppointmentPage, CalendarData } from "@/features/appointments/model";
import { loadAppointmentPage, loadCalendar, resolveScope } from "@/features/appointments/service";
import { logError } from "@/lib/log";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { fail, ok, type ActionResult } from "@/lib/result";
import { createClient } from "@/lib/supabase/server";

async function viewerFor(tenantId: string) {
  const supabase = await createClient();
  const viewer = await resolveTenantAccess(supabase, tenantId);
  return viewer ? { supabase, viewer } : null;
}

export async function appointmentPageAction(input: unknown): Promise<ActionResult<AppointmentPage>> {
  const parsed = appointmentPageInput.safeParse(input);
  if (!parsed.success) return fail("VALIDATION", "Check the filters and try again.");
  try {
    const access = await viewerFor(parsed.data.tenantId);
    if (!access) return fail("FORBIDDEN", "You do not have access to this workspace.");
    const scope = await resolveScope(access.supabase, access.viewer, parsed.data.staffId);
    return ok(await loadAppointmentPage(access.supabase, access.viewer, scope, parsed.data));
  } catch (error) {
    logError("appointments.page", error);
    return fail("INTERNAL", "Appointments could not be loaded.");
  }
}

export async function appointmentCalendarAction(input: unknown): Promise<ActionResult<CalendarData>> {
  const parsed = appointmentCalendarInput.safeParse(input);
  if (!parsed.success) return fail("VALIDATION", "Check the dates and try again.");
  try {
    const access = await viewerFor(parsed.data.tenantId);
    if (!access) return fail("FORBIDDEN", "You do not have access to this workspace.");
    const scope = await resolveScope(access.supabase, access.viewer, parsed.data.staffId);
    return ok(await loadCalendar(access.supabase, access.viewer, scope, parsed.data));
  } catch (error) {
    logError("appointments.calendar", error);
    return fail("INTERNAL", "Appointments could not be loaded.");
  }
}
