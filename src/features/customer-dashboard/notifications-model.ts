import { z } from "zod";
import type { Tables } from "@/types/database.types";

const notificationPayloadSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  message: z.string().trim().min(1).max(500).optional(),
  appointment_id: z.uuid().optional(),
});

type NotificationCopy = {
  title: string;
  description: string;
  icon: CustomerNotificationIcon;
};

export type CustomerNotificationIcon = "bell" | "calendar" | "check-circle" | "clock" | "close";

export type CustomerDashboardNotification = {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  icon: CustomerNotificationIcon;
  unread: boolean;
  appointmentId: string | null;
};

export type CustomerNotificationRow = Pick<
  Tables<"notifications">,
  "id" | "type" | "payload" | "read_at" | "created_at"
>;

const notificationCopy = new Map<string, NotificationCopy>(Object.entries({
  customer_appointment_pending: {
    title: "Appointment request received",
    description: "Your appointment request is awaiting confirmation.",
    icon: "clock",
  },
  customer_appointment_confirmed: {
    title: "Appointment confirmed",
    description: "Your appointment has been confirmed.",
    icon: "check-circle",
  },
  customer_appointment_rejected: {
    title: "Appointment declined",
    description: "Your appointment request was declined.",
    icon: "calendar",
  },
  customer_appointment_rescheduled: {
    title: "Appointment rescheduled",
    description: "Your appointment schedule has changed.",
    icon: "calendar",
  },
  customer_appointment_cancelled: {
    title: "Appointment cancelled",
    description: "Your appointment has been cancelled.",
    icon: "close",
  },
} satisfies Record<string, NotificationCopy>));

export const customerNotificationTypes = [...notificationCopy.keys()];

export function mapCustomerNotification(row: CustomerNotificationRow): CustomerDashboardNotification {
  const parsedPayload = notificationPayloadSchema.safeParse(row.payload);
  const payload = parsedPayload.success ? parsedPayload.data : undefined;

  const copy = notificationCopy.get(row.type) ?? {
    title: "New update",
    description: "You have a new update.",
    icon: "bell" as const,
  };
  return {
    id: row.id,
    title: payload?.title ?? copy.title,
    description: payload?.message ?? copy.description,
    timestamp: row.created_at,
    icon: copy.icon,
    unread: row.read_at === null,
    appointmentId: payload?.appointment_id ?? null,
  };
}
