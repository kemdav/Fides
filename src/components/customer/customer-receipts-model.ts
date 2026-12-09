import {
  bookingDate, bookingReference, bookingTime, paymentMethod,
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

export function receiptDateTime(iso: string): string {
  return `${bookingDate(iso, MANILA_TIMEZONE)} · ${bookingTime(iso, MANILA_TIMEZONE)}`;
}

export function receiptMethod(method: string): string {
  if (method === "cash") return "Cash at Studio";
  if (method === "bank_transfer") return "Bank Transfer";
  return paymentMethod(method);
}
