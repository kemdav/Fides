import { assemblePdf } from "../../lib/pdf-document.ts";
import type { PdfLine } from "../../lib/pdf-document.ts";
import { MANILA_TIMEZONE } from "../../lib/payments.ts";
import { timezoneLabel } from "../customer-appointments/model.ts";
import { receiptCharges, receiptDateTime, receiptMethod } from "./model.ts";
import type { CustomerReceipt } from "./model.ts";

const php = (cents: number): string => `PHP ${(cents / 100).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export type ReceiptPdfInput = {
  receipt: CustomerReceipt;
  customerName: string;
  business: { name: string; address: string; phone: string };
};

/** the customer's payment receipt as a one page PDF. same layout idea as the subscription invoice pdf */
export function buildReceiptPdf({ receipt, customerName, business }: ReceiptPdfInput): Uint8Array {
  const { booking } = receipt;
  const lines: PdfLine[] = [];
  let y = 752;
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
  y -= 12;

  row("Receipt number", receipt.number, true);
  row("Booking ID", booking.reference);
  row("Payment date", `${receiptDateTime(receipt.paidAt)} (${timezoneLabel(MANILA_TIMEZONE)})`);
  row("Status", receipt.status, true);
  row("Payment method", receiptMethod(receipt.method));
  row("Reference number", receipt.reference);
  if (receipt.refundedAt) row("Refunded on", receiptDateTime(receipt.refundedAt));
  if (receipt.voidedAt) row("Voided on", receiptDateTime(receipt.voidedAt));
  y -= 10;

  line("Appointment Summary", 11, true, 17);
  row("Customer", customerName);
  row("Appointment date", receiptDateTime(booking.startsAt));
  row("Branch", booking.branchName || "Main Branch");
  row("Specialist", booking.staffName || "Unassigned");
  y -= 10;

  line("Service Breakdown", 11, true, 17);
  for (const charge of receiptCharges(booking)) row(charge.label, php(charge.cents));
  row("Booking total", php(booking.totalCents));
  if (receipt.previouslyPaid > 0) row("Previous payments", php(receipt.previouslyPaid));
  if (receipt.netCents > 0) row("Net amount", php(receipt.netCents));
  if (receipt.vatCents > 0) row("VAT", php(receipt.vatCents));
  row("Total paid (this payment)", php(receipt.amountCents), true);
  row("Remaining balance at payment", php(receipt.remaining), true);
  y -= 10;

  line("Operational receipt: this is the studio's record of your payment, issued through Fides.", 8, false, 11);
  line("It is not a tax invoice or an official BIR receipt.", 8);
  if (receipt.vatCents === 0) line("VAT details are not recorded for this payment.", 8);

  return assemblePdf(lines);
}
