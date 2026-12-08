// turns a stored notification into what a person reads
import { z } from "zod";
import type { IconName } from "@/components/admin/icon";
import { formatPeso } from "../../lib/payments.ts";
import type { Audience } from "./schema.ts";

const FALLBACK_ZONE = "Asia/Manila";

const text = z.string().optional().catch(undefined);
const payload = z
  .object({
    appointmentId: text,
    inquiryId: text,
    customerName: text,
    senderName: text,
    topic: text,
    startsAt: text,
    timezone: text,
    amountCents: z.number().optional().catch(undefined),
  })
  .catch({});

type Payload = z.infer<typeof payload>;

export type NotificationRow = { id: string; type: string; payload: unknown; read_at: string | null; created_at: string };

export type NotificationTarget = { kind: "booking" | "own-booking" | "inquiry"; id: string };

export type InboxItem = {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  icon: IconName;
  unread: boolean;
  target: NotificationTarget | null;
};

export type InquiryDetails = { name: string; email: string; phone: string | null; topic: string; message: string; receivedAt: string };

type Words = { who: string; when: string; data: Payload };
type Template = { title: string; icon: IconName; text: (words: Words) => string };

const team: Record<string, Template> = {
  booking_new: { title: "New online booking", icon: "calendar", text: ({ who, when }) => `${who} booked ${when}.` },
  booking_pending: { title: "Booking needs approval", icon: "clock", text: ({ who, when }) => `${who} requested ${when}.` },
  booking_assigned: { title: "New appointment for you", icon: "calendar", text: ({ who, when }) => `${who} on ${when}.` },
  booking_cancelled_by_customer: { title: "Customer cancelled", icon: "alert", text: ({ who, when }) => `${who} cancelled ${when}.` },
  booking_cancelled: { title: "Appointment cancelled", icon: "alert", text: ({ who, when }) => `${who} on ${when} was cancelled.` },
  booking_rescheduled_by_customer: { title: "Customer rescheduled", icon: "calendar", text: ({ who, when }) => `${who} moved to ${when}.` },
  booking_rescheduled: { title: "Appointment moved", icon: "calendar", text: ({ who, when }) => `${who} is now on ${when}.` },
  checked_in: { title: "Customer checked in", icon: "check-circle", text: ({ who, when }) => `${who} checked in for ${when}.` },
  waitlist_converted: { title: "Booked from the waiting list", icon: "user-plus", text: ({ who, data, when }) => (data.startsAt ? `${who} is booked for ${when}.` : `${who} now has an appointment.`) },
  inquiry_new: { title: "New storefront inquiry", icon: "letter", text: ({ data }) => `${data.senderName ?? "A visitor"} asked about ${data.topic ?? "your business"}.` },
};

const customer: Record<string, Template> = {
  booking_received: { title: "Booking request sent", icon: "clock", text: ({ when }) => `Your request for ${when} is waiting for approval.` },
  booking_confirmed: { title: "Booking confirmed", icon: "check-circle", text: ({ when }) => `Your appointment on ${when} is confirmed.` },
  booking_reminder: { title: "Appointment reminder", icon: "clock", text: ({ when }) => `You have an appointment on ${when}.` },
  booking_rejected: { title: "Booking declined", icon: "alert", text: ({ when }) => `Your request for ${when} was declined.` },
  booking_cancelled: { title: "Booking cancelled", icon: "alert", text: ({ when }) => `Your appointment on ${when} was cancelled.` },
  booking_rescheduled: { title: "Booking moved", icon: "calendar", text: ({ when }) => `Your appointment is now on ${when}.` },
  booking_completed: { title: "Visit completed", icon: "check-circle", text: ({ when }) => `Thank you for visiting on ${when}.` },
  payment_received: { title: "Payment received", icon: "card", text: ({ data }) => (data.amountCents === undefined ? "Your payment was recorded." : `We received ${formatPeso(data.amountCents)}.`) },
  waitlist_slot: { title: "A slot opened up", icon: "bell", text: () => "Contact the business to take your place from the waiting list." },
};

function formatWhen({ startsAt, timezone }: Payload): string {
  const date = startsAt ? new Date(startsAt) : null;
  if (!date || Number.isNaN(date.getTime())) return "an appointment";
  const format = (timeZone: string): string =>
    new Intl.DateTimeFormat("en-US", { timeZone, month: "short", day: "numeric", hour: "numeric", minute: "2-digit", hour12: true }).format(date);
  try {
    return format(timezone ?? FALLBACK_ZONE);
  } catch {
    return format(FALLBACK_ZONE);
  }
}

function targetOf(audience: Audience, data: Payload): NotificationTarget | null {
<<<<<<< HEAD
  if (audience === "team" && data.inquiryId) return { kind: "inquiry", id: data.inquiryId };
=======
  // a customer is taken to their own bookings, never to a team screen
  if (audience === "customer") return data.appointmentId ? { kind: "own-booking", id: data.appointmentId } : null;
  if (data.inquiryId) return { kind: "inquiry", id: data.inquiryId };
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577
  return data.appointmentId ? { kind: "booking", id: data.appointmentId } : null;
}

export function toInboxItem(row: NotificationRow, audience: Audience): InboxItem {
  const data = payload.parse(row.payload);
  const templates = audience === "team" ? team : customer;
  const template = Object.hasOwn(templates, row.type) ? templates[row.type] : undefined;
  return {
    id: row.id,
    title: template?.title ?? "Update",
    description: template?.text({ who: data.customerName ?? "A customer", when: formatWhen(data), data }) ?? "Something changed in this business.",
    timestamp: row.created_at,
    icon: template?.icon ?? "bell",
    unread: row.read_at === null,
    target: targetOf(audience, data),
  };
}
