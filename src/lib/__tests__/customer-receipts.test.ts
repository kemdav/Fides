import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { receiptOpenSchema, receiptParamsSchema } from "../../features/customer-receipts/schema.ts";
import { buildReceiptPdf, parseBrandColor, pickBrandColor } from "../../features/customer-receipts/pdf.ts";
import { buildReceipts, paymentCountsAsPaid, receiptCharges, receiptInDateRange, summarizeReceipts } from "../../features/customer-receipts/model.ts";
import type { ReceiptAppointmentRow, ReceiptPaymentRow } from "../../features/customer-receipts/model.ts";

const APPOINTMENT: ReceiptAppointmentRow = {
  id: "77777777-7777-4777-8777-777777777713", startsAt: "2026-11-20T02:00:00Z", totalCents: 245000,
  staffName: "Elena Cruz", branchName: null, address: "Cebu City",
  lines: [{ name: "Balayage", priceCents: 150000 }, { name: "Gel Manicure", priceCents: 95000 }],
};

function payment(id: string, amountCents: number, status: ReceiptPaymentRow["status"], paidAt: string, extra: Partial<ReceiptPaymentRow> = {}): ReceiptPaymentRow {
  return {
    id: `aaaaaaaa-0000-4000-8000-00000000000${id}`, appointmentId: APPOINTMENT.id, amountCents, netCents: 0, vatCents: 0,
    method: "cash", status, reference: `REF-${id}`, paidAt, refundedAt: null, voidedAt: null, ...extra,
  };
}

describe("buildReceipts", () => {
  it("marks a deposit Partial and the balance Paid, newest first", () => {
    const receipts = buildReceipts([payment("1", 50000, "paid", "2026-11-18T02:00:00Z"), payment("2", 195000, "paid", "2026-11-20T04:00:00Z")], [APPOINTMENT]);
    assert.deepEqual(receipts.map((r) => [r.status, r.previouslyPaid, r.remaining]), [["Paid", 50000, 0], ["Partial", 0, 195000]]);
  });

  it("keeps refunded and voided payments listed without counting them as paid", () => {
    const receipts = buildReceipts([
      payment("1", 100000, "refunded", "2026-11-18T02:00:00Z", { refundedAt: "2026-11-19T02:00:00Z" }),
      payment("2", 245000, "paid", "2026-11-20T04:00:00Z"),
      payment("3", 5000, "voided", "2026-11-21T04:00:00Z", { voidedAt: "2026-11-21T05:00:00Z" }),
    ], [APPOINTMENT]);
    assert.deepEqual(receipts.map((r) => r.status), ["Voided", "Paid", "Refunded"]);
    assert.equal(receipts.find((r) => r.status === "Paid")?.previouslyPaid, 0);
  });

  it("skips a payment whose booking is not visible to the customer", () => {
    assert.deepEqual(buildReceipts([payment("1", 100, "paid", "2026-11-18T02:00:00Z")], []), []);
  });
});

describe("receiptCharges", () => {
  it("shows an adjustment when the lines do not add up to the total", () => {
    assert.deepEqual(receiptCharges({ ...APPOINTMENT, totalCents: 250000 }).at(-1), { label: "Additional Charges", cents: 5000 });
    assert.deepEqual(receiptCharges({ lines: [], totalCents: 1000 }), [{ label: "Appointment Charges", cents: 1000 }]);
  });
});

describe("summarizeReceipts", () => {
  it("counts paid visits, money paid and open balances", () => {
    const summary = summarizeReceipts([
      { status: "completed", totalCents: 150000, paymentStatus: "paid", paidAmounts: [150000] },
      { status: "confirmed", totalCents: 150000, paymentStatus: "partial", paidAmounts: [30000] },
      { status: "pending_approval", totalCents: 95000, paymentStatus: "unpaid", paidAmounts: [] },
      { status: "cancelled", totalCents: 95000, paymentStatus: "partial", paidAmounts: [20000] },
    ]);
    assert.deepEqual(summary, { visits: 1, spent: 200000, pending: 215000 });
  });
});

describe("receiptInDateRange", () => {
  it("compares Manila calendar days and treats an empty bound as open", () => {
    // 2026-11-20T17:00Z is already 21 November in Manila
    assert.equal(receiptInDateRange("2026-11-20T17:00:00Z", "2026-11-21", "2026-11-21"), true);
    assert.equal(receiptInDateRange("2026-11-20T17:00:00Z", "", "2026-11-20"), false);
    assert.equal(receiptInDateRange("2026-11-20T17:00:00Z", "", ""), true);
  });
});

describe("receipt params", () => {
  it("accepts a slug and payment id and ignores a malformed deep link", () => {
    assert.equal(receiptParamsSchema.safeParse({ slug: "bella-vita", paymentId: "aaaaaaaa-0000-4000-8000-000000000001" }).success, true);
    assert.equal(receiptParamsSchema.safeParse({ slug: "Bad Slug", paymentId: "x" }).success, false);
    const open = receiptOpenSchema.parse({ payment: "nope", booking: "aaaaaaaa-0000-4000-8000-000000000001" });
    assert.equal(open.payment, undefined);
    assert.equal(open.booking, "aaaaaaaa-0000-4000-8000-000000000001");
  });
});

describe("receipt pdf", () => {
  it("includes the receipt details, VAT when recorded and the operational notice", () => {
    const [receipt] = buildReceipts([payment("1", 245000, "paid", "2026-11-20T04:00:00Z", { netCents: 218750, vatCents: 26250 })], [APPOINTMENT]);
    assert.ok(receipt);
    const text = new TextDecoder().decode(buildReceiptPdf({ receipt, customerName: "Servease", business: { name: "Bella Vita", address: "", phone: "" } }));
    assert.ok(text.startsWith("%PDF-1.4"));
    for (const expected of [receipt.number, "Bella Vita", "Cebu City", "PHP 2,450.00", "PHP 262.50", "PAID", "AMOUNT PAID", "Operational receipt"]) assert.ok(text.includes(expected), expected);
  });
});

describe("brand colour", () => {
  it("reads short and long hex and rejects anything else", () => {
    assert.deepEqual(parseBrandColor("#c35000"), [195, 80, 0]);
    assert.deepEqual(parseBrandColor("#fff"), [255, 255, 255]);
    assert.equal(parseBrandColor("orange"), null);
    assert.equal(parseBrandColor(null), null);
  });

  it("skips a colour too light for white paper and falls back to the app brand", () => {
    assert.deepEqual(pickBrandColor(["#FBF8F3", "#2E5BFF"]), [46, 91, 255]);
    assert.deepEqual(pickBrandColor(["#FBF8F3", null]), [195, 80, 0]);
  });
});

describe("paymentCountsAsPaid", () => {
  it("counts paid and partial payments and never refunded or voided ones", () => {
    assert.deepEqual(["paid", "partial", "refunded", "voided", "pending"].map(paymentCountsAsPaid), [true, true, false, false, false]);
  });
});
