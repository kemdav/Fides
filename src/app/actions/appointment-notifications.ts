"use server";

import { z } from "zod";
import {
  listMerchantAppointmentNotifications,
  markMerchantAppointmentNotificationsRead,
} from "@/features/notifications/dashboard";
import { fail, ok, type ActionResult } from "@/lib/result";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { tenantSlugSchema } from "@/lib/validations/booking";
import { createClient } from "@/lib/supabase/server";
import { logError } from "@/lib/log";

const loadInputSchema = z.object({ slug: tenantSlugSchema });
const markReadInputSchema = z.object({
  slug: tenantSlugSchema,
  notificationIds: z.array(z.uuid()).min(1).max(100),
});

async function getNotificationAccess(slug: string) {
  const supabase = await createClient();
  const { data: tenant, error } = await supabase
    .from("tenants")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();

  if (error) throw error;
  if (!tenant) return { supabase, access: null };

  const access = await resolveTenantAccess(supabase, tenant.id);
  return { supabase, access };
}

export async function loadMerchantAppointmentNotificationsAction(
  rawInput: z.input<typeof loadInputSchema>,
): Promise<ActionResult<Awaited<ReturnType<typeof listMerchantAppointmentNotifications>>>> {
  const parsed = loadInputSchema.safeParse(rawInput);
  if (!parsed.success) return fail("VALIDATION", "Invalid notification request.");

  try {
    const { supabase, access } = await getNotificationAccess(parsed.data.slug);
    if (!access) return fail("FORBIDDEN", "You cannot view notifications for this workspace.");

    const notifications = await listMerchantAppointmentNotifications(
      supabase,
      access.tenantId,
      access.userId,
    );
    return ok(notifications);
  } catch (error) {
    logError("appointment-notifications.load", error);
    return fail("INTERNAL", "Unable to load appointment notifications.");
  }
}

export async function markMerchantAppointmentNotificationsReadAction(
  rawInput: z.input<typeof markReadInputSchema>,
): Promise<ActionResult<void>> {
  const parsed = markReadInputSchema.safeParse(rawInput);
  if (!parsed.success) return fail("VALIDATION", "Invalid notification request.");

  try {
    const { supabase, access } = await getNotificationAccess(parsed.data.slug);
    if (!access) return fail("FORBIDDEN", "You cannot update notifications for this workspace.");

    await markMerchantAppointmentNotificationsRead(
      supabase,
      access.tenantId,
      access.userId,
      [...new Set(parsed.data.notificationIds)],
    );
    return ok(undefined);
  } catch (error) {
    logError("appointment-notifications.read", error);
    return fail("INTERNAL", "Unable to update appointment notifications.");
  }
}
