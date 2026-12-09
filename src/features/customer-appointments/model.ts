// what a customer sees of their own bookings. no server code, so screens and tests can share it
import type { AvailabilityContext } from "../../lib/booking/availability.ts";
import type { BookingBootstrapDto } from "../../lib/booking/dtos.ts";
import { evaluateCustomerSelfServiceWindow } from "../../lib/booking/policies.ts";
import { formatPeso } from "../../lib/payments.ts";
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
  lines: { serviceId: string; name: string; durationMinutes: number; priceCents: number }[];
  notes: string | null;
  createdAt: string;
  cancelledAt: string | null;
  cancellationReason: string | null;
  paymentStatus: "unpaid" | "partial" | "paid";
  payments: { id: string; amountCents: number; method: string; reference: string; paidAt: string }[];
};

export type PortalBranch = { id: string | null; name: string; bootstrap: BookingBootstrapDto };
export type PortalCatalog = {
  open: boolean;
  contact: { name: string; email: string; phone: string };
  branches: PortalBranch[];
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

/** the overview's shorter form, without the weekday, so a row keeps to one line on a phone */
export const bookingDate = (iso: string, timezone: string): string =>
  inZone(timezone, { month: "short", day: "numeric", year: "numeric" }).format(new Date(iso));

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

/** "Asia/Manila (UTC+8)", so times are never ambiguous to someone booking from elsewhere */
export function timezoneLabel(timezone: string): string {
  const offset = inZone(timezone, { timeZoneName: "shortOffset" }).formatToParts(new Date()).find((part) => part.type === "timeZoneName")?.value;
  return offset ? `${timezone} (${offset.replace("GMT", "UTC")})` : timezone;
}

export const bookingLongDay = (iso: string, timezone: string): string =>
  inZone(timezone, { weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(new Date(iso));

export const METHOD_LABELS: Record<string, string> = {
  cash: "Cash", gcash: "GCash", maya: "Maya", card: "Card", bank_transfer: "Bank transfer", ewallet: "E-wallet", other: "Other",
};
export const paymentMethod = (method: string): string => METHOD_LABELS[method] ?? method.replaceAll("_", " ");

/** add-ons are not stored one by one, so whatever the services do not explain is shown together */
export const extrasCents = (booking: Pick<CustomerBooking, "totalCents" | "lines">): number =>
  Math.max(0, booking.totalCents - booking.lines.reduce((sum, line) => sum + line.priceCents, 0));

export const paidCents = (booking: Pick<CustomerBooking, "payments">): number =>
  booking.payments.reduce((sum, payment) => sum + payment.amountCents, 0);

export function bookingPayment(booking: Pick<CustomerBooking, "status" | "totalCents" | "payments" | "paymentStatus">): {
  label: string;
  tone: BookingTone;
  due: number;
} {
  const paid = paidCents(booking);
  const closed = BOOKING_STATUS[booking.status].group === "closed" || booking.status === "no_show";
  if (booking.paymentStatus === "paid" || (booking.totalCents > 0 && paid >= booking.totalCents)) return { label: "Paid", tone: "success", due: 0 };
  if (closed) return paid > 0 ? { label: "Partly paid", tone: "info", due: 0 } : { label: "No payment due", tone: "neutral", due: 0 };
  const due = Math.max(0, booking.totalCents - paid);
  return paid > 0 ? { label: "Partly paid", tone: "info", due } : { label: "Unpaid", tone: "neutral", due };
}

/** only what really happened to the booking, from its own timestamps */
export function bookingHistory(booking: Pick<CustomerBooking, "createdAt" | "cancelledAt" | "payments">): { at: string; message: string }[] {
  return [
    { at: booking.createdAt, message: "Appointment booked" },
    ...booking.payments.map((payment) => ({ at: payment.paidAt, message: `Payment of ${formatPeso(payment.amountCents)} received` })),
    ...(booking.cancelledAt ? [{ at: booking.cancelledAt, message: "Appointment cancelled" }] : []),
  ].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

export type ReceiptSummary = { visits: number; spent: number; pending: number };

export type ReceiptSummaryRow = {
  status: BookingStatus;
  totalCents: number;
  paymentStatus: CustomerBooking["paymentStatus"];
  /** amounts of the payments recorded as paid, in cents */
  paidAmounts: readonly number[];
};

/** the receipts page cards: fully paid visits, money paid so far, and what is still owed on open bookings */
export function summarizeReceipts(rows: readonly ReceiptSummaryRow[]): ReceiptSummary {
  return rows.reduce<ReceiptSummary>((summary, row) => {
    const paid = row.paidAmounts.reduce((total, amount) => total + amount, 0);
    const settled = row.paymentStatus === "paid" || (row.totalCents > 0 && paid >= row.totalCents);
    // closed bookings owe nothing, whatever was or was not paid
    const closed = BOOKING_STATUS[row.status].group === "closed" || row.status === "no_show";
    if (paid > 0 && settled) summary.visits += 1;
    summary.spent += paid;
    if (!settled && !closed) summary.pending += Math.max(0, row.totalCents - paid);
    return summary;
  }, { visits: 0, spent: 0, pending: 0 });
}
