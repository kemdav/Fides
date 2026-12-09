// what each appointment email says. no server code, so it can be tested
import { z } from "zod";
import { formatPeso } from "../../lib/payments.ts";

export const appointmentDetails = z.object({
  id: z.string(),
  status: z.string(),
  startsAt: z.string(),
  timezone: z.string(),
  totalCents: z.number(),
  services: z.array(z.string()),
  staffName: z.string().nullable(),
  branchName: z.string().nullable(),
  address: z.string().nullable(),
  phone: z.string().nullable(),
  brandColor: z.string().nullable(),
  secondaryColor: z.string().nullable(),
  accentColor: z.string().nullable(),
  typography: z.string().nullable(),
});

export type AppointmentDetails = z.infer<typeof appointmentDetails>;

type Words = { label: string; heading: string; body: (when: string) => string };

const WORDS: Record<string, Words> = {
  booking_received: { label: "Booking request", heading: "We received your booking", body: (when) => `Your request for ${when} is waiting for approval. We will email you once it is confirmed.` },
  booking_confirmed: { label: "Booking confirmed", heading: "Your booking is confirmed", body: (when) => `See you on ${when}.` },
  booking_rejected: { label: "Booking declined", heading: "Your request was declined", body: (when) => `We could not take your request for ${when}. Please choose another time or contact us.` },
  booking_cancelled: { label: "Booking cancelled", heading: "Your booking was cancelled", body: (when) => `Your appointment on ${when} will not go ahead.` },
  booking_rescheduled: { label: "Booking moved", heading: "Your appointment has a new time", body: (when) => `Your appointment is now on ${when}.` },
  booking_reminder: { label: "Reminder", heading: "Your appointment is coming up", body: (when) => `This is a reminder of your appointment on ${when}.` },
};

/** the check-in code goes out only with news that the visit is on */
const WITH_CODE = new Set(["booking_confirmed", "booking_rescheduled", "booking_reminder"]);

export function isAppointmentEmail(type: string): boolean {
  return Object.hasOwn(WORDS, type);
}

export function appointmentWhen(startsAt: string, timezone: string): string {
  const format = (timeZone: string): string =>
    new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true }).format(new Date(startsAt));
  try {
    return format(timezone);
  } catch {
    return format("Asia/Manila");
  }
}

export type AppointmentCopy = { label: string; heading: string; body: string; rows: [string, string][]; checkInCode: string | null };

export function appointmentCopy(type: string, details: AppointmentDetails): AppointmentCopy | null {
  const words = Object.hasOwn(WORDS, type) ? WORDS[type] : undefined;
  if (!words) return null;
  const when = appointmentWhen(details.startsAt, details.timezone);
  const rows: [string, string | null][] = [
    ["Service", details.services.join(", ") || null],
    ["When", `${when} (${details.timezone})`],
    ["With", details.staffName],
    ["Total", formatPeso(details.totalCents)],
    ["Branch", details.branchName],
    ["Address", details.address],
    ["Contact", details.phone],
  ];
  return {
    label: words.label,
    heading: words.heading,
    body: words.body(when),
    rows: rows.filter((row): row is [string, string] => Boolean(row[1])),
    // a booking cancelled before the email left gets no code
    checkInCode: WITH_CODE.has(type) && details.status === "confirmed" ? details.id : null,
  };
}
