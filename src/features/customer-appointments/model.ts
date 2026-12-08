// what a customer sees of their own bookings. no server code, so screens and tests can share it
import type { AvailabilityContext } from "../../lib/booking/availability.ts";
import { evaluateCustomerSelfServiceWindow } from "../../lib/booking/policies.ts";
import type { Database } from "../../types/database.types.ts";

export type BookingStatus = Database["public"]["Enums"]["appointment_status"];
export type BookingGroup = "upcoming" | "past" | "closed";
export type BookingTone = "success" | "warning" | "neutral" | "danger" | "info";

export const BOOKING_STATUS: Record<BookingStatus, { label: string; tone: BookingTone; group: BookingGroup }> = {
  pending_approval: { label: "Pending approval", tone: "warning", group: "upcoming" },
  confirmed: { label: "Confirmed", tone: "success", group: "upcoming" },
  checked_in: { label: "Checked in", tone: "info", group: "upcoming" },
  in_service: { label: "In service", tone: "info", group: "upcoming" },
  completed: { label: "Completed", tone: "neutral", group: "past" },
  no_show: { label: "No-show", tone: "neutral", group: "past" },
  cancelled: { label: "Cancelled", tone: "danger", group: "closed" },
  rejected: { label: "Declined", tone: "danger", group: "closed" },
  expired: { label: "Expired", tone: "neutral", group: "closed" },
};

export type SelfService = { canCancel: boolean; canReschedule: boolean; notice: string | null };

export type CustomerBooking = SelfService & {
  id: string;
  reference: string;
  status: BookingStatus;
  group: BookingGroup;
  startsAt: string;
  endsAt: string;
  timezone: string;
  totalCents: number;
  services: string[];
  serviceIds: string[];
  staffName: string | null;
  branchName: string | null;
  address: string | null;
};

export const bookingReference = (id: string): string => id.slice(0, 8).toUpperCase();

/** a visit nobody closed off is still over once its time has passed */
export function bookingGroupOf(status: BookingStatus, endsAt: string, now: Date): BookingGroup {
  const { group } = BOOKING_STATUS[status];
  return group === "upcoming" && Date.parse(endsAt) < now.getTime() ? "past" : group;
}

export function selfServiceFor(input: {
  status: BookingStatus;
  startsAt: string;
  open: boolean;
  cancellationWindowHours: number | null | undefined;
  rescheduleWindowHours: number | null | undefined;
  cancellationPolicyNotes?: string | null;
  now?: Date;
}): SelfService {
  if (input.status !== "pending_approval" && input.status !== "confirmed") {
    return { canCancel: false, canReschedule: false, notice: null };
  }
  if (!input.open) {
    return { canCancel: false, canReschedule: false, notice: "This business is not taking changes online right now. Please contact them directly." };
  }
  const check = (action: "cancel" | "reschedule") =>
    evaluateCustomerSelfServiceWindow({
      action,
      appointmentStartsAt: input.startsAt,
      cancellationWindowHours: input.cancellationWindowHours,
      rescheduleWindowHours: input.rescheduleWindowHours,
      cancellationPolicyNotes: input.cancellationPolicyNotes,
      now: input.now,
    });
  const cancel = check("cancel");
  const move = check("reschedule");
  return { canCancel: cancel.allowed, canReschedule: move.allowed, notice: cancel.message ?? move.message };
}

/** a moved booking keeps the length it was booked with, add-ons included */
export function withBookedDuration(context: AvailabilityContext, serviceId: string, minutes: number): AvailabilityContext {
  return {
    ...context,
    services: context.services.map((service) => (service.id === serviceId ? { ...service, durationMinutes: minutes } : service)),
  };
}

export const bookedMinutes = (startsAt: string, endsAt: string): number =>
  Math.round((Date.parse(endsAt) - Date.parse(startsAt)) / 60_000);

function inZone(timezone: string, options: Intl.DateTimeFormatOptions, locale = "en-US"): Intl.DateTimeFormat {
  try {
    return new Intl.DateTimeFormat(locale, { ...options, timeZone: timezone });
  } catch {
    return new Intl.DateTimeFormat(locale, { ...options, timeZone: "Asia/Manila" });
  }
}

export const bookingDayKey = (iso: string, timezone: string): string =>
  inZone(timezone, { year: "numeric", month: "2-digit", day: "2-digit" }, "en-CA").format(new Date(iso));

export const bookingDay = (iso: string, timezone: string): string =>
  inZone(timezone, { weekday: "short", month: "short", day: "numeric", year: "numeric" }).format(new Date(iso));

export const bookingDayNumber = (iso: string, timezone: string): string => inZone(timezone, { day: "numeric" }).format(new Date(iso));

export const bookingMonth = (iso: string, timezone: string): string =>
  inZone(timezone, { month: "short", year: "numeric" }).format(new Date(iso));

export const bookingTime = (iso: string, timezone: string): string =>
  inZone(timezone, { hour: "numeric", minute: "2-digit", hour12: true }).format(new Date(iso));

export const bookingTimes = (booking: Pick<CustomerBooking, "startsAt" | "endsAt" | "timezone">): string =>
  `${bookingTime(booking.startsAt, booking.timezone)} – ${bookingTime(booking.endsAt, booking.timezone)}`;

export const bookingSchedule = (booking: Pick<CustomerBooking, "startsAt" | "endsAt" | "timezone">): string =>
  `${bookingDay(booking.startsAt, booking.timezone)} · ${bookingTimes(booking)}`;

export const bookingTitle = (booking: Pick<CustomerBooking, "services">): string => booking.services.join(", ") || "Appointment";

/** an .ics file the customer's calendar can open */
export function calendarFileHref(booking: CustomerBooking, businessName: string): string {
  const stamp = (iso: string): string => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const text = (value: string): string => value.replaceAll("\\", "\\\\").replaceAll(",", "\\,").replaceAll(";", "\\;").replace(/\r?\n/g, "\\n");
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Fides//Appointments//EN", "BEGIN:VEVENT",
    `UID:${booking.id}@fides`, `DTSTAMP:${stamp(booking.startsAt)}`, `DTSTART:${stamp(booking.startsAt)}`, `DTEND:${stamp(booking.endsAt)}`,
    `SUMMARY:${text(`${bookingTitle(booking)} - ${businessName}`)}`,
    ...(booking.address ? [`LOCATION:${text(booking.address)}`] : []),
    "END:VEVENT", "END:VCALENDAR", "",
  ];
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(lines.join("\r\n"))}`;
}
