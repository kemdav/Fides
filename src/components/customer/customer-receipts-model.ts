import {
  bookingDate, bookingPayment, bookingReference, bookingTime, paidCents, paymentMethod,
} from "@/features/customer-appointments/model";
import type { CustomerBooking } from "@/features/customer-appointments/model";
import { MANILA_TIMEZONE } from "@/lib/payments";

export const receiptStatuses = {
  Paid: "success",
  "Deposit Paid": "warning",
  Refunded: "danger",
} as const;

export type ReceiptStatus = keyof typeof receiptStatuses;

export type CustomerReceipt = {
  number: string;
  booking: CustomerBooking;
  payment: CustomerBooking["payments"][number];
  status: ReceiptStatus;
  previouslyPaid: number;
  remaining: number;
};

export function receiptHistory(bookings: readonly CustomerBooking[]): CustomerReceipt[] {
  return bookings.flatMap((booking) => {
    let paid = 0;
    return [...booking.payments]
      .sort((first, second) => Date.parse(first.paidAt) - Date.parse(second.paidAt) || first.id.localeCompare(second.id))
      .map((payment): CustomerReceipt => {
        const previouslyPaid = paid;
        paid += payment.amountCents;
        const remaining = Math.max(0, booking.totalCents - paid);
        return {
          number: `RC-${bookingReference(payment.id)}`, booking, payment, previouslyPaid, remaining,
          status: remaining === 0 ? "Paid" : "Deposit Paid",
        };
      });
  }).sort((first, second) => Date.parse(second.payment.paidAt) - Date.parse(first.payment.paidAt));
}

export function receiptTotals(bookings: readonly CustomerBooking[]): { visits: number; spent: number; pending: number } {
  return bookings.reduce((totals, booking) => {
    const paid = paidCents(booking);
    if (paid > 0 && (booking.paymentStatus === "paid" || paid >= booking.totalCents)) totals.visits += 1;
    totals.spent += paid;
    totals.pending += bookingPayment(booking).due;
    return totals;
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
