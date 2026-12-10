import { PdfPage, fitText } from "../../lib/pdf-document.ts";
import type { Rgb } from "../../lib/pdf-document.ts";
import { MANILA_TIMEZONE } from "../../lib/payments.ts";
import { timezoneLabel } from "../customer-appointments/model.ts";
import { receiptCharges, receiptDateTime, receiptMethod } from "./model.ts";
import type { CustomerReceipt, ReceiptStatus } from "./model.ts";

// neutral tokens from globals.css (ink, muted, hairline, mist) and the app's own default brand (burnt)
const INK: Rgb = [9, 16, 29];
const MUTED: Rgb = [84, 93, 105];
const LINE: Rgb = [220, 225, 231];
const WHITE: Rgb = [255, 255, 255];
const DEFAULT_BRAND: Rgb = [195, 80, 0];
// status colours stay semantic (success, warning, danger, neutral), whatever the business brand is
const STATUS_COLOR: Record<ReceiptStatus, Rgb> = { Paid: [21, 128, 61], Partial: [180, 83, 9], Refunded: [185, 28, 28], Voided: [84, 93, 105] };

const LEFT = 48;
const RIGHT = 564;

const php = (cents: number): string => `PHP ${(cents / 100).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** the pdf font has no middle dot, so the date and time are joined with a comma */
const when = (iso: string): string => receiptDateTime(iso).replace(" · ", ", ");

/** #rgb or #rrggbb from the business settings. anything else falls back to the app brand */
export function parseBrandColor(value: string | null | undefined): Rgb | null {
  const hex = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value?.trim() ?? "")?.[1];
  if (!hex) return null;
  const full = hex.length === 3 ? [...hex].map((char) => char + char).join("") : hex;
  const packed = parseInt(full, 16);
  return [(packed >> 16) & 255, (packed >> 8) & 255, packed & 255];
}

const mix = (from: Rgb, to: Rgb, amount: number): Rgb => [
  Math.round(from[0] * (1 - amount) + to[0] * amount),
  Math.round(from[1] * (1 - amount) + to[1] * amount),
  Math.round(from[2] * (1 - amount) + to[2] * amount),
];

function luminance([r, g, b]: Rgb): number {
  const channel = (value: number): number => {
    const scaled = value / 255;
    return scaled <= 0.03928 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** text that stays readable on the brand colour */
const onColor = (background: Rgb): Rgb => (luminance(background) > 0.4 ? INK : WHITE);

const initialsOf = (name: string): string =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]?.toUpperCase() ?? "").join("") || "B";

/** the first business colour dark enough to show on white paper (3:1 contrast). a cream brand colour falls through to the next one */
export function pickBrandColor(candidates: readonly (string | null | undefined)[]): Rgb {
  for (const candidate of candidates) {
    const color = parseBrandColor(candidate);
    if (color && luminance(color) <= 0.3) return color;
  }
  return DEFAULT_BRAND;
}

export type ReceiptPdfInput = {
  receipt: CustomerReceipt;
  customerName: string;
  business: { name: string; address: string; phone: string; brandColor?: string | null; accentColor?: string | null; secondaryColor?: string | null };
  /** when the file was made, shown in the footer */
  generatedAt?: Date;
};

/** the customer's payment receipt as a one page PDF, in the business's own brand colours */
export function buildReceiptPdf({ receipt, customerName, business, generatedAt = new Date() }: ReceiptPdfInput): Uint8Array {
  const { booking } = receipt;
  const brand = pickBrandColor([business.brandColor, business.accentColor, business.secondaryColor]);
  const accent = mix(brand, INK, 0.25);
  const tint = mix(brand, WHITE, 0.9);
  const statusColor = STATUS_COLOR[receipt.status];
  const page = new PdfPage();

  // brand bar, business identity on the left, document title on the right
  page.rect(0, 784, 612, 8, brand);
  page.rect(LEFT, 712, 46, 46, brand);
  page.text(initialsOf(business.name), LEFT + 23, 729, { size: 16, bold: true, color: onColor(brand), align: "center" });
  page.text(fitText(business.name, 16, 260, true), LEFT + 60, 743, { size: 16, bold: true, color: INK });
  page.text(fitText(booking.address || business.address || "Address unavailable", 8.5, 320), LEFT + 60, 729, { size: 8.5, color: MUTED });
  if (business.phone) page.text(fitText(business.phone, 8.5, 260), LEFT + 60, 717, { size: 8.5, color: MUTED });

  page.text("RECEIPT", RIGHT, 744, { size: 26, bold: true, color: INK, align: "right" });
  page.text(receipt.number, RIGHT, 726, { size: 10, bold: true, color: MUTED, align: "right" });
  page.rect(RIGHT - 78, 698, 78, 18, mix(statusColor, WHITE, 0.88));
  page.text(receipt.status.toUpperCase(), RIGHT - 39, 703.5, { size: 8.5, bold: true, color: statusColor, align: "center" });

  page.line(LEFT, 684, RIGHT, 684, brand, 1.5);

  // three columns of plain facts
  const columns: { title: string; items: [string, string][] }[] = [
    { title: "Billed to", items: [["Customer", customerName], ["Booking ID", booking.reference], ["Issued by", business.name]] },
    { title: "Payment", items: [["Method", receiptMethod(receipt.method)], ["Reference number", receipt.reference], ["Paid on", when(receipt.paidAt)]] },
    { title: "Appointment", items: [["Date and time", when(booking.startsAt)], ["Branch", booking.branchName || "Main Branch"], ["Specialist", booking.staffName || "Unassigned"]] },
  ];
  const columnWidth = (RIGHT - LEFT) / 3;
  columns.forEach((column, index) => {
    const x = LEFT + index * columnWidth;
    page.text(column.title.toUpperCase(), x, 662, { size: 8, bold: true, color: accent });
    column.items.forEach(([label, value], row) => {
      const y = 644 - row * 30;
      page.text(label, x, y, { size: 8, color: MUTED });
      page.text(fitText(value, 10, columnWidth - 16, true), x, y - 12, { size: 10, bold: true, color: INK });
    });
  });
  page.text(`Times shown in ${timezoneLabel(MANILA_TIMEZONE)}.`, LEFT, 552, { size: 7.5, color: MUTED });

  let y = 514;
  if (receipt.status === "Refunded" || receipt.status === "Voided") {
    const changedAt = receipt.status === "Refunded" ? receipt.refundedAt : receipt.voidedAt;
    page.rect(LEFT, y - 8, RIGHT - LEFT, 30, mix(statusColor, WHITE, 0.9));
    page.rect(LEFT, y - 8, 4, 30, statusColor);
    page.text(`This payment was ${receipt.status.toLowerCase()}${changedAt ? ` on ${when(changedAt)}` : ""}. It is not counted as money paid.`, LEFT + 16, y + 3, { size: 9, bold: true, color: statusColor });
    y -= 46;
  }

  // itemised table
  page.rect(LEFT, y - 8, RIGHT - LEFT, 26, tint);
  page.line(LEFT, y + 18, RIGHT, y + 18, brand, 1.5);
  page.text("DESCRIPTION", LEFT + 12, y + 1, { size: 8, bold: true, color: accent });
  page.text("AMOUNT", RIGHT - 12, y + 1, { size: 8, bold: true, color: accent, align: "right" });
  y -= 8;
  for (const charge of receiptCharges(booking).slice(0, 7)) {
    y -= 26;
    page.text(fitText(charge.label, 10, 380), LEFT + 12, y + 9, { size: 10, color: INK });
    page.text(php(charge.cents), RIGHT - 12, y + 9, { size: 10, color: INK, align: "right" });
    page.line(LEFT, y, RIGHT, y, LINE);
  }

  // note on the left, totals on the right
  const notesTop = y - 20;
  const note = receipt.status === "Paid"
    ? ["Paid in full.", "Thank you for your visit."]
    : receipt.status === "Partial"
      ? ["Partial payment received.", `${php(receipt.remaining)} is still due on this booking.`]
      : ["This payment is no longer counted", "toward your booking balance."];
  page.text("NOTE", LEFT + 12, notesTop, { size: 8, bold: true, color: accent });
  note.forEach((text, index) => page.text(text, LEFT + 12, notesTop - 16 - index * 13, { size: 9.5, bold: index === 0, color: index === 0 ? INK : MUTED }));

  const labelX = 340;
  let ty = notesTop + 8;
  const totalRow = (label: string, cents: number): void => {
    ty -= 22;
    page.text(label, labelX, ty + 7, { size: 9.5, color: MUTED });
    page.text(php(cents), RIGHT - 12, ty + 7, { size: 9.5, color: INK, align: "right" });
    page.line(labelX, ty, RIGHT, ty, LINE);
  };
  totalRow("Booking total", booking.totalCents);
  if (receipt.previouslyPaid > 0) totalRow("Paid before this payment", receipt.previouslyPaid);
  if (receipt.netCents > 0) totalRow("Net of VAT", receipt.netCents);
  if (receipt.vatCents > 0) totalRow("VAT", receipt.vatCents);
  ty -= 40;
  page.rect(labelX - 12, ty, RIGHT - labelX + 12, 34, brand);
  page.text("AMOUNT PAID", labelX, ty + 13, { size: 9, bold: true, color: onColor(brand) });
  page.text(php(receipt.amountCents), RIGHT - 12, ty + 12, { size: 14, bold: true, color: onColor(brand), align: "right" });
  ty -= 22;
  page.text("Balance remaining", labelX, ty + 7, { size: 9.5, bold: true, color: INK });
  page.text(php(receipt.remaining), RIGHT - 12, ty + 7, { size: 9.5, bold: true, color: INK, align: "right" });

  // footer
  page.line(LEFT, 76, RIGHT, 76, LINE);
  page.text(fitText(`${business.name}${business.phone ? `  |  ${business.phone}` : ""}`, 8, 300, true), LEFT, 62, { size: 8, bold: true, color: INK });
  page.text("Operational receipt issued through Fides. It is not a tax invoice or an official BIR receipt.", LEFT, 50, { size: 7.5, color: MUTED });
  if (receipt.vatCents === 0) page.text("VAT details are not recorded for this payment.", LEFT, 39, { size: 7.5, color: MUTED });
  page.text(`Generated ${when(generatedAt.toISOString())}`, RIGHT, 62, { size: 8, color: MUTED, align: "right" });
  page.text("Page 1 of 1", RIGHT, 50, { size: 7.5, color: MUTED, align: "right" });

  return page.toBytes();
}
