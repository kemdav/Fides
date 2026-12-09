import { assemblePdf } from "@/lib/pdf-document";
import type { PdfLine } from "@/lib/pdf-document";
import { MANILA_TIMEZONE } from "@/lib/payments";
import { timezoneLabel } from "./model";
import type { ReceiptDocument } from "./bookings";
import { receiptDateTime, receiptMethod } from "./receipts";

const php = (cents: number): string => `PHP ${(cents / 100).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** the customer's payment receipt as a one page PDF */
export function buildReceiptPdf({ receipt, customerName, business }: ReceiptDocument): Uint8Array {
  const { booking, payment } = receipt;
  const lines: PdfLine[] = [];
  let y = 750;
  const line = (text: string, size = 10, bold = false, gap = size + 5): void => {
    lines.push({ text, size, bold, x: 52, y });
    y -= gap;
  };
  const row = (label: string, value: string, bold = false): void => {
    lines.push({ text: label, size: 10, x: 52, y });
    lines.push({ text: value, size: 10, bold, x: 330, y });
    y -= 19;
  };

  line("Payment Receipt", 22, true, 30);
  line(business.name, 12, true, 16);
  line(booking.address || business.address || "Address unavailable", 9, false, 13);
  if (business.phone) line(business.phone, 9, false, 13);
  y -= 14;

  row("Receipt number", receipt.number, true);
  row("Booking ID", booking.reference);
  row("Payment date", `${receiptDateTime(payment.paidAt)} (${timezoneLabel(MANILA_TIMEZONE)})`);
  row("Status", receipt.status);
  row("Payment method", receiptMethod(payment.method));
  row("Payment reference", payment.reference || "-");
  y -= 12;

  line("Appointment Summary", 11, true, 17);
  row("Customer", customerName);
  row("Appointment date", receiptDateTime(booking.startsAt));
  row("Branch", booking.branchName || "Main Branch");
  row("Specialist", booking.staffName || "Unassigned");
  y -= 12;

  line("Service Breakdown", 11, true, 17);
  const serviceTotal = booking.lines.reduce((total, item) => total + item.priceCents, 0);
  if (booking.lines.length === 0) row("Appointment charges", php(booking.totalCents));
  for (const item of booking.lines) row(item.name, php(item.priceCents));
  const adjustment = booking.totalCents - serviceTotal;
  if (booking.lines.length > 0 && adjustment !== 0) row(adjustment > 0 ? "Additional charges" : "Price adjustment", php(adjustment));
  row("Subtotal", php(booking.totalCents));
  if (receipt.previouslyPaid > 0) row("Previous payments", php(receipt.previouslyPaid));
  row("Total paid (this payment)", php(payment.amountCents), true);
  row("Remaining balance at payment", php(receipt.remaining), true);
  y -= 8;
  line("VAT / tax details are unavailable in the payment record.", 8);

  return assemblePdf(lines);
}
