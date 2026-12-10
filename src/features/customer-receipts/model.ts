import { bookingDate, bookingTime, paymentMethod } from "../customer-appointments/model.ts";
import type { BookingStatus } from "../customer-appointments/model.ts";
import { MANILA_TIMEZONE } from "../../lib/payments.ts";

export const receiptStatuses = {
  Paid: "success",
  Partial: "warning",
  Refunded: "danger",
  Voided: "neutral",
} as const;

export type ReceiptStatus = keyof typeof receiptStatuses;

export type ReceiptLine = { name: string; priceCents: number };

export type ReceiptPaymentRow = {
  id: string;
  appointmentId: string;
  amountCents: number;
  netCents: number;
  vatCents: number;
  method: string;
  status: "paid" | "partial" | "refunded" | "voided";
  reference: string;
  paidAt: string;
  refundedAt: string | null;
  voidedAt: string | null;
};

export type ReceiptAppointmentRow = {
  id: string;
  startsAt: string;
  totalCents: number;
  staffName: string | null;
  branchName: string | null;
  address: string | null;
  lines: ReceiptLine[];
};

export type CustomerReceipt = {
  id: string;
  number: string;
  status: ReceiptStatus;
  paidAt: string;
  method: string;
  reference: string;
  amountCents: number;
  netCents: number;
  vatCents: number;
  previouslyPaid: number;
  remaining: number;
  refundedAt: string | null;
  voidedAt: string | null;
  booking: ReceiptAppointmentRow & { reference: string };
};

export type ReceiptSummary = { visits: number; spent: number; pending: number };

/** one rule for the list and the kpi cards: paid and partial payments are money received, refunded and voided are not */
export function paymentCountsAsPaid(status: string): boolean {
  return status === "paid" || status === "partial";
}

export const bookingReference = (id: string): string => id.slice(0, 8).toUpperCase();

/** every payment of the customer as a receipt, newest first. refunded and voided payments stay listed but never count as money paid */
export function buildReceipts(payments: readonly ReceiptPaymentRow[], appointments: readonly ReceiptAppointmentRow[]): CustomerReceipt[] {
  const byId = new Map(appointments.map((appointment) => [appointment.id, appointment]));
  const receipts: CustomerReceipt[] = [];
  const groups = Map.groupBy(payments, (payment) => payment.appointmentId);
  for (const [appointmentId, group] of groups) {
    const appointment = byId.get(appointmentId);
    if (!appointment) continue;
    let paid = 0;
    const ordered = [...group].sort((first, second) => Date.parse(first.paidAt) - Date.parse(second.paidAt) || first.id.localeCompare(second.id));
    for (const payment of ordered) {
      const previouslyPaid = paid;
      const counts = paymentCountsAsPaid(payment.status);
      if (counts) paid += payment.amountCents;
      const remaining = Math.max(0, appointment.totalCents - paid);
      const status: ReceiptStatus = payment.status === "refunded" ? "Refunded"
        : payment.status === "voided" ? "Voided"
        : remaining === 0 ? "Paid" : "Partial";
      receipts.push({
        id: payment.id,
        number: `RC-${bookingReference(payment.id)}`,
        status, previouslyPaid, remaining,
        paidAt: payment.paidAt, method: payment.method, reference: payment.reference,
        amountCents: payment.amountCents, netCents: payment.netCents, vatCents: payment.vatCents,
        refundedAt: payment.refundedAt, voidedAt: payment.voidedAt,
        booking: { ...appointment, reference: bookingReference(appointment.id) },
      });
    }
  }
  return receipts.sort((first, second) => Date.parse(second.paidAt) - Date.parse(first.paidAt) || second.id.localeCompare(first.id));
}

export type ReceiptSummaryRow = {
  status: BookingStatus;
  totalCents: number;
  paymentStatus: "unpaid" | "partial" | "paid";
  /** amounts of the payments recorded as paid, in cents */
  paidAmounts: readonly number[];
};

const CLOSED: ReadonlySet<BookingStatus> = new Set(["cancelled", "rejected", "expired", "no_show"]);

/** the receipts page cards: fully paid visits, money paid so far, and what is still owed on open bookings */
export function summarizeReceipts(rows: readonly ReceiptSummaryRow[]): ReceiptSummary {
  return rows.reduce<ReceiptSummary>((summary, row) => {
    const paid = row.paidAmounts.reduce((total, amount) => total + amount, 0);
    const settled = row.paymentStatus === "paid" || (row.totalCents > 0 && paid >= row.totalCents);
    if (paid > 0 && settled) summary.visits += 1;
    summary.spent += paid;
    if (!settled && !CLOSED.has(row.status)) summary.pending += Math.max(0, row.totalCents - paid);
    return summary;
  }, { visits: 0, spent: 0, pending: 0 });
}

export function receiptDateTime(iso: string): string {
  return `${bookingDate(iso, MANILA_TIMEZONE)} · ${bookingTime(iso, MANILA_TIMEZONE)}`;
}

export function receiptMethod(method: string): string {
  if (method === "cash") return "Cash at Studio";
  if (method === "bank_transfer") return "Bank Transfer";
  return paymentMethod(method);
}

/** the services the booking was charged for, with whatever the lines do not explain shown as one adjustment */
export function receiptCharges(booking: Pick<ReceiptAppointmentRow, "lines" | "totalCents">): { label: string; cents: number }[] {
  if (booking.lines.length === 0) return [{ label: "Appointment Charges", cents: booking.totalCents }];
  const charges = booking.lines.map((line) => ({ label: line.name, cents: line.priceCents }));
  const adjustment = booking.totalCents - booking.lines.reduce((total, line) => total + line.priceCents, 0);
  if (adjustment !== 0) charges.push({ label: adjustment > 0 ? "Additional Charges" : "Price Adjustment", cents: adjustment });
  return charges;
}

export function receiptPdfName(number: string): string {
  return `${number}.pdf`;
}

/** receipts on or between two Manila dates (yyyy-mm-dd). an empty bound is open */
export function receiptInDateRange(paidAt: string, from: string, to: string): boolean {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: MANILA_TIMEZONE }).format(new Date(paidAt));
  return (!from || day >= from) && (!to || day <= to);
}
