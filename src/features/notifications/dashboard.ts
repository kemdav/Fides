import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/types/database.types";

const appointmentNotificationType = z.enum([
  "appointment_created",
  "appointment_rescheduled",
  "appointment_cancelled",
]);

const appointmentNotificationPayload = z.object({
  event: z.enum(["created", "rescheduled", "cancelled"]),
  appointment_id: z.string().uuid(),
  customer_name: z.string().min(1),
  staff_name: z.string().min(1),
  starts_at: z.iso.datetime({ offset: true }),
  ends_at: z.iso.datetime({ offset: true }),
  timezone: z.string().min(1),
});

export type MerchantAppointmentNotification = {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  kind: "booking";
  recordId: string;
  icon: "calendar" | "check-circle" | "close";
  unread: boolean;
};

type UserClient = SupabaseClient<Database>;

const eventCopy = {
  created: { title: "New Appointment Booked", verb: "was booked" },
  rescheduled: { title: "Appointment Rescheduled", verb: "was rescheduled" },
  cancelled: { title: "Appointment Cancelled", verb: "was cancelled" },
} as const;

function formatSchedule(startsAt: string, timezone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(startsAt));
}

export async function listMerchantAppointmentNotifications(
  supabase: UserClient,
  tenantId: string,
  recipientId: string,
): Promise<MerchantAppointmentNotification[]> {
  const { data, error } = await supabase
    .from("notifications")
    .select("id, type, payload, read_at, created_at")
    .eq("tenant_id", tenantId)
    .eq("recipient_id", recipientId)
    .in("type", ["appointment_created", "appointment_rescheduled", "appointment_cancelled"])
    .order("created_at", { ascending: false })
    .limit(30);

  if (error) throw new Error(`Could not load appointment notifications: ${error.code ?? "failed"}`);

  return (data ?? []).map((row) => {
    const type = appointmentNotificationType.parse(row.type);
    const payload = appointmentNotificationPayload.parse(row.payload);
    const copy = eventCopy[payload.event];
    if (type !== `appointment_${payload.event}`) {
      throw new Error("Appointment notification type does not match its event.");
    }

    return {
      id: row.id,
      title: copy.title,
      description: `${payload.customer_name}'s appointment ${copy.verb} for ${formatSchedule(payload.starts_at, payload.timezone)}.`,
      timestamp: row.created_at,
      kind: "booking",
      recordId: payload.appointment_id,
      icon: payload.event === "cancelled" ? "close" : payload.event === "created" ? "calendar" : "check-circle",
      unread: row.read_at === null,
    };
  });
}

export async function markMerchantAppointmentNotificationsRead(
  supabase: UserClient,
  tenantId: string,
  recipientId: string,
  notificationIds: readonly string[],
): Promise<void> {
  if (notificationIds.length === 0) return;

  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("tenant_id", tenantId)
    .eq("recipient_id", recipientId)
    .in("id", [...notificationIds])
    .is("read_at", null);

  if (error) throw new Error(`Could not mark appointment notifications as read: ${error.code ?? "failed"}`);
}
