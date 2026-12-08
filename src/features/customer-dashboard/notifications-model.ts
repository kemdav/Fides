import { z } from "zod";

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

export type CustomerNotificationRow = {
  id: string;
  type: string;
  payload: unknown;
  read_at: string | null;
  created_at: string;
};

const notificationCopy: Record<string, NotificationCopy> = {
  appointment_pending: {
    title: "Appointment request received",
    description: "Your appointment request is awaiting confirmation.",
    icon: "clock",
  },
  appointment_confirmed: {
    title: "Appointment confirmed",
    description: "Your appointment has been confirmed.",
    icon: "check-circle",
  },
  appointment_created: {
    title: "Booking received",
    description: "Your appointment request has been received.",
    icon: "calendar",
  },
  appointment_rescheduled: {
    title: "Appointment rescheduled",
    description: "Your appointment schedule has changed.",
    icon: "calendar",
  },
  appointment_cancelled: {
    title: "Appointment cancelled",
    description: "Your appointment has been cancelled.",
    icon: "close",
  },
};

export function mapCustomerNotification(row: CustomerNotificationRow): CustomerDashboardNotification {
  const parsedPayload = notificationPayloadSchema.safeParse(row.payload);
  if (!parsedPayload.success) throw new Error("Customer notification payload is invalid.");

  const copy = notificationCopy[row.type] ?? {
    title: "New update",
    description: "You have a new update.",
    icon: "bell" as const,
  };
  return {
    id: row.id,
    title: parsedPayload.data.title ?? copy.title,
    description: parsedPayload.data.message ?? copy.description,
    timestamp: row.created_at,
    icon: copy.icon,
    unread: row.read_at === null,
    appointmentId: parsedPayload.data.appointment_id ?? null,
  };
}
