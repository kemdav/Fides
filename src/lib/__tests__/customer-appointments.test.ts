import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  mapAppointmentLineItem,
  mapDbAppointmentStatusToLabel,
  mapRawCustomerAppointment,
  type RawCustomerAppointmentRow,
} from "../../features/customer-appointments/mappers.ts";
import { summarizeReceipts } from "../../features/customer-appointments/model.ts";
import { buildReceiptPdf } from "../../features/customer-appointments/receipt-pdf.ts";
import { receiptHistory } from "../../features/customer-appointments/receipts.ts";
import type { CustomerBooking } from "../../features/customer-appointments/model.ts";
import {
  CUSTOMER_REVIEW_COMMENT_MAX,
  customerCancelAppointmentInputSchema,
  customerRescheduleAppointmentInputSchema,
  getCustomerRescheduleSlotsInputSchema,
  submitCustomerReviewInputSchema,
} from "../../features/customer-appointments/schema.ts";

const TENANT_ID = "11111111-1111-4111-8111-111111111101";
const APPT_ID = "22222222-2222-4222-8222-222222222201";
const BRANCH_ID = "33333333-3333-4333-8333-333333333301";
const STAFF_ID = "44444444-4444-4444-8444-444444444401";
const SERVICE_ID = "55555555-5555-4555-8555-555555555501";
const PACKAGE_ID = "66666666-6666-4666-8666-666666666601";
const ADDON_ID = "77777777-7777-4777-8777-777777777701";

function makeRawRow(
  overrides: Partial<RawCustomerAppointmentRow> = {}
): RawCustomerAppointmentRow {
  return {
    id: APPT_ID,
    tenant_id: TENANT_ID,
    branch_id: BRANCH_ID,
    staff_id: STAFF_ID,
    starts_at: "2026-12-15T02:30:00.000Z",
    ends_at: "2026-12-15T04:00:00.000Z",
    status: "confirmed",
    notes: null,
    cancellation_reason: null,
    cancelled_at: null,
    created_at: "2026-12-08T01:00:00.000Z",
    total_cents: 205000,
    paid_cents: 50000,
    branches: { name: "Cebu Main", address: "24 Mango Ave, Cebu City" },
    staff_members: { full_name: "Mika Reyes" },
    appointment_services: [
      {
        id: "line-1",
        line_type: "service",
        item_name: "Wellness Massage",
        service_id: SERVICE_ID,
        package_id: null,
        addon_id: null,
        price_cents: 145000,
        duration_minutes: 60,
      },
      {
        id: "line-2",
        line_type: "package",
        item_name: "Renewal Package",
        service_id: null,
        package_id: PACKAGE_ID,
        addon_id: null,
        price_cents: 35000,
        duration_minutes: 15,
      },
      {
        id: "line-3",
        line_type: "addon",
        item_name: null,
        service_id: null,
        package_id: null,
        addon_id: ADDON_ID,
        price_cents: 25000,
        duration_minutes: 15,
        service_addons: { name: "Aromatherapy Oil" },
      },
    ],
    payments: [
      {
        id: "pay-1",
        amount_cents: 50000,
        method: "gcash",
        status: "paid",
        reference: null,
        reference_number: "RC-1024",
        paid_at: "2026-12-08T02:00:00.000Z",
      },
    ],
    appointment_status_history: [
      {
        id: "hist-2",
        from_status: "pending_approval",
        to_status: "confirmed",
        note: "Studio confirmed your booking",
        changed_at: "2026-12-08T03:00:00.000Z",
      },
      {
        id: "hist-1",
        from_status: "pending_approval",
        to_status: "pending_approval",
        note: null,
        changed_at: "2026-12-08T01:00:00.000Z",
      },
    ],
    qr_passes: [
      {
        token: "88888888-8888-4888-8888-888888888801",
        expires_at: "2026-12-16T00:00:00.000Z",
        used_at: null,
      },
    ],
    reviews: null,
    ...overrides,
  };
}

describe("customer-appointments schemas", () => {
  it("validates review submission rating and trims comment", () => {
    const parsed = submitCustomerReviewInputSchema.parse({
      tenantId: TENANT_ID,
      appointmentId: APPT_ID,
      rating: 5,
      comment: "  Great massage!  ",
    });
    assert.equal(parsed.rating, 5);
    assert.equal(parsed.comment, "Great massage!");

    assert.equal(
      submitCustomerReviewInputSchema.safeParse({
        tenantId: TENANT_ID,
        appointmentId: APPT_ID,
        rating: 0,
      }).success,
      false
    );
    assert.equal(
      submitCustomerReviewInputSchema.safeParse({
        tenantId: TENANT_ID,
        appointmentId: APPT_ID,
        rating: 6,
      }).success,
      false
    );
    assert.equal(
      submitCustomerReviewInputSchema.safeParse({
        tenantId: TENANT_ID,
        appointmentId: APPT_ID,
        rating: 4,
        comment: "x".repeat(CUSTOMER_REVIEW_COMMENT_MAX + 1),
      }).success,
      false
    );
  });

  it("validates reschedule slot query dates and UUIDs", () => {
    const ok = getCustomerRescheduleSlotsInputSchema.safeParse({
      tenantId: TENANT_ID,
      appointmentId: APPT_ID,
      date: "2026-12-20",
    });
    assert.equal(ok.success, true);

    assert.equal(
      getCustomerRescheduleSlotsInputSchema.safeParse({
        tenantId: TENANT_ID,
        appointmentId: APPT_ID,
        date: "2026-02-30",
      }).success,
      false
    );
    assert.equal(
      getCustomerRescheduleSlotsInputSchema.safeParse({
        tenantId: "bad-id",
        appointmentId: APPT_ID,
        date: "2026-12-20",
      }).success,
      false
    );
  });

  it("validates cancel and reschedule mutation payloads", () => {
    assert.equal(
      customerCancelAppointmentInputSchema.safeParse({
        tenantId: TENANT_ID,
        appointmentId: APPT_ID,
        reason: "  Schedule conflict  ",
      }).success,
      true
    );
    assert.equal(
      customerRescheduleAppointmentInputSchema.safeParse({
        tenantId: TENANT_ID,
        appointmentId: APPT_ID,
        startsAt: "2026-12-20T10:00:00+08:00",
        expectedStart: "2026-12-15T10:30:00+08:00",
      }).success,
      true
    );
    assert.equal(
      customerRescheduleAppointmentInputSchema.safeParse({
        tenantId: TENANT_ID,
        appointmentId: APPT_ID,
        startsAt: "2026-12-20T10:00:00",
        expectedStart: "2026-12-15T10:30:00+08:00",
      }).success,
      false
    );
  });
});

describe("customer-appointments mappers", () => {
  it("resolves line items safely when service_id is null", () => {
    const pkgItem = mapAppointmentLineItem({
      id: "line-pkg",
      line_type: "package",
      item_name: "Glow Package",
      service_id: null,
      package_id: PACKAGE_ID,
      addon_id: null,
      price_cents: 35000,
      duration_minutes: 30,
    });
    assert.equal(pkgItem.lineType, "package");
    assert.equal(pkgItem.name, "Glow Package");

    const addonItem = mapAppointmentLineItem({
      id: "line-addon",
      line_type: "addon",
      item_name: null,
      service_id: null,
      package_id: null,
      addon_id: ADDON_ID,
      price_cents: 25000,
      duration_minutes: 15,
      service_addons: { name: "Hot Stone" },
    });
    assert.equal(addonItem.lineType, "addon");
    assert.equal(addonItem.name, "Hot Stone");

    const fallbackItem = mapAppointmentLineItem({
      id: "line-unknown",
      line_type: "addon",
      item_name: null,
      service_id: null,
      package_id: null,
      addon_id: null,
      price_cents: 10000,
      duration_minutes: 10,
    });
    assert.equal(fallbackItem.name, "Add-on");
  });

  it("maps appointment DTO with line items, payments, receipt, QR, and chronological history", () => {
    const nowMs = Date.parse("2026-12-10T00:00:00.000Z");
    const dto = mapRawCustomerAppointment(makeRawRow(), nowMs);

    assert.equal(dto.status, "Confirmed");
    assert.equal(dto.title, "Wellness Massage + Renewal Package");
    assert.equal(dto.primaryServiceId, SERVICE_ID);
    assert.equal(dto.primaryPackageId, PACKAGE_ID);
    assert.equal(dto.durationMinutes, 90);
    assert.equal(dto.branchName, "Cebu Main");
    assert.equal(dto.branchAddress, "24 Mango Ave, Cebu City");
    assert.equal(dto.staffName, "Mika Reyes");
    assert.equal(dto.totalCents, 205000);
    assert.equal(dto.paidCents, 50000);
    assert.equal(dto.remainingCents, 155000);
    assert.equal(dto.paymentStatus, "partial");
    assert.deepEqual(dto.receipt, {
      number: "RC-1024",
      method: "GCash",
      amountCents: 50000,
      paidAt: "2026-12-08T02:00:00.000Z",
    });
    assert.equal(dto.checkInCode, APPT_ID);
    assert.equal(dto.qrPassToken, "88888888-8888-4888-8888-888888888801");
    assert.equal(dto.updates.length, 2);
    assert.equal(dto.updates[0]?.message, "Appointment requested");
    assert.equal(dto.updates[1]?.message, "Studio confirmed your booking");
  });

  it("maps cancelled and completed appointments with reviews accurately", () => {
    const cancelled = mapRawCustomerAppointment(
      makeRawRow({
        status: "cancelled",
        cancellation_reason: "Plans changed",
        cancelled_at: "2026-12-09T00:00:00.000Z",
        payments: [],
        paid_cents: 0,
      })
    );
    assert.equal(cancelled.status, "Cancelled");
    assert.equal(cancelled.remainingCents, 0);
    assert.equal(cancelled.paymentStatus, "none");

    const completed = mapRawCustomerAppointment(
      makeRawRow({
        status: "completed",
        payments: [
          {
            id: "pay-full",
            amount_cents: 205000,
            method: "card",
            status: "paid",
            reference: "CH-99",
            reference_number: null,
            paid_at: "2026-12-15T04:05:00.000Z",
          },
        ],
        reviews: {
          id: "rev-1",
          rating: 5,
          comment: "Wonderful experience",
          status: "pending",
          created_at: "2026-12-15T06:00:00.000Z",
        },
      })
    );
    assert.equal(completed.status, "Completed");
    assert.equal(completed.paymentStatus, "paid");
    assert.equal(completed.remainingCents, 0);
    assert.equal(completed.receipt?.number, "CH-99");
    assert.equal(completed.receipt?.method, "Card");
    assert.deepEqual(completed.review, {
      id: "rev-1",
      appointmentId: APPT_ID,
      rating: 5,
      comment: "Wonderful experience",
      status: "pending",
      createdAt: "2026-12-15T06:00:00.000Z",
    });
  });

  it("maps all db appointment statuses to labels", () => {
    assert.equal(mapDbAppointmentStatusToLabel("pending_approval"), "Pending approval");
    assert.equal(mapDbAppointmentStatusToLabel("confirmed"), "Confirmed");
    assert.equal(mapDbAppointmentStatusToLabel("checked_in"), "Checked in");
    assert.equal(mapDbAppointmentStatusToLabel("in_service"), "In service");
    assert.equal(mapDbAppointmentStatusToLabel("completed"), "Completed");
    assert.equal(mapDbAppointmentStatusToLabel("no_show"), "No-show");
    assert.equal(mapDbAppointmentStatusToLabel("cancelled"), "Cancelled");
  });
});

describe("summarizeReceipts", () => {
  it("counts paid visits, money paid and open balances", () => {
    const summary = summarizeReceipts([
      { status: "completed", totalCents: 150000, paymentStatus: "paid", paidAmounts: [150000] },
      { status: "completed", totalCents: 245000, paymentStatus: "paid", paidAmounts: [50000, 195000] },
      { status: "confirmed", totalCents: 150000, paymentStatus: "partial", paidAmounts: [30000] },
      { status: "pending_approval", totalCents: 95000, paymentStatus: "unpaid", paidAmounts: [] },
      { status: "cancelled", totalCents: 95000, paymentStatus: "unpaid", paidAmounts: [] },
    ]);
    assert.deepEqual(summary, { visits: 2, spent: 425000, pending: 215000 });
  });

  it("owes nothing on a closed booking even with a deposit", () => {
    const summary = summarizeReceipts([{ status: "cancelled", totalCents: 100000, paymentStatus: "partial", paidAmounts: [20000] }]);
    assert.deepEqual(summary, { visits: 0, spent: 20000, pending: 0 });
  });
});

describe("receipt pdf", () => {
  const booking = {
    id: "77777777-7777-4777-8777-777777777713", reference: "77777777", totalCents: 245000, startsAt: "2026-11-20T02:00:00Z",
    staffName: "Elena Cruz", branchName: null, address: null,
    lines: [{ serviceId: "s1", name: "Balayage (color)", durationMinutes: 45, priceCents: 150000 }],
    payments: [
      { id: "aaaaaaaa-0000-4000-8000-000000000001", amountCents: 50000, method: "card", reference: "CARD-1", paidAt: "2026-11-18T02:00:00Z" },
      { id: "aaaaaaaa-0000-4000-8000-000000000002", amountCents: 195000, method: "cash", reference: "CASH-1", paidAt: "2026-11-20T04:00:00Z" },
    ],
  } as unknown as CustomerBooking;

  it("splits a deposit and balance into two receipts with the right balances", () => {
    const receipts = receiptHistory([booking]);
    assert.deepEqual(receipts.map((r) => [r.status, r.previouslyPaid, r.remaining]), [["Paid", 50000, 0], ["Deposit Paid", 0, 195000]]);
  });

  it("builds a pdf with the receipt details", () => {
    const [receipt] = receiptHistory([booking]);
    assert.ok(receipt);
    const bytes = buildReceiptPdf({ receipt, customerName: "Servease", business: { name: "Bella Vita", address: "Cebu", phone: "" } });
    const text = new TextDecoder().decode(bytes);
    assert.ok(text.startsWith("%PDF-1.4"));
    assert.ok(text.includes(receipt.number) && text.includes("Bella Vita") && text.includes("PHP 1,950.00"));
  });
});
