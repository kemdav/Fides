import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { bookingInput, statusUpdateInput } from "../../features/appointments/mutation-schema.ts";
import { inquiryInput } from "../../features/inquiries/schema.ts";
import { createPackageSchema } from "../../features/services/schema.ts";
import { convertEntryInput, walkInInput } from "../../features/walk-ins/schema.ts";
import { dbErrorMessage } from "../db-errors.ts";
import { likeLiteral } from "../search.ts";

const ID = "11111111-1111-4111-8111-111111111111";

describe("appointment input", () => {
  it("maps screen labels to stored statuses and refuses anything else", () => {
    assert.equal(statusUpdateInput.parse({ appointmentId: ID, newStatus: "Check In" }).newStatus, "checked_in");
    for (const newStatus of ["Deleted", "", "constructor"]) {
      assert.equal(statusUpdateInput.safeParse({ appointmentId: ID, newStatus }).success, false, newStatus);
    }
  });

  it("accepts both time formats and refuses a broken date", () => {
    for (const time of ["14:30", "2:30 PM", ""]) assert.equal(bookingInput.safeParse({ customerName: "Ana", date: "2026-12-10", time }).success, true, time);
    assert.equal(bookingInput.safeParse({ customerName: "Ana", date: "10/12/2026" }).success, false);
    assert.equal(bookingInput.safeParse({ customerName: "Ana", time: "25:00" }).success, false);
    assert.equal(bookingInput.safeParse({ customerName: "   " }).success, false);
  });
});

describe("walk-in input", () => {
  const walkIn = { customerName: "Ana", customerPhone: "09171234567", serviceId: ID, staffId: "any", date: "2026-12-10", time: "10:45 AM" };

  it("needs a name, a number and real ids", () => {
    assert.equal(walkInInput.safeParse(walkIn).success, true);
    assert.equal(walkInInput.safeParse({ ...walkIn, customerPhone: " " }).success, false);
    assert.equal(walkInInput.safeParse({ ...walkIn, serviceId: "haircut" }).success, false);
  });

  it("refuses a slot that ends before it starts", () => {
    const entry = { waitlistEntryId: ID, staffId: ID, startsAt: "2026-12-10T03:00:00Z", endsAt: "2026-12-10T02:00:00Z" };
    assert.equal(convertEntryInput.safeParse(entry).success, false);
  });
});

describe("catalog and inquiry input", () => {
  it("refuses prices and durations that are not whole, positive numbers", () => {
    const bundle = { tenantId: ID, name: "Glow", durationMinutes: 45, priceCents: 35000, serviceIds: [ID] };
    assert.equal(createPackageSchema.safeParse(bundle).success, true);
    for (const change of [{ priceCents: -1 }, { priceCents: Number.NaN }, { durationMinutes: 30.5 }, { serviceIds: [] }, { serviceIds: ["x),id.neq.(y"] }]) {
      assert.equal(createPackageSchema.safeParse({ ...bundle, ...change }).success, false, JSON.stringify(change));
    }
  });

  it("limits what a visitor can send", () => {
    const inquiry = { slug: "bella-vita", name: "Ana", email: "ana@example.test", phone: "", topic: "Hair", message: "Hello" };
    assert.equal(inquiryInput.safeParse(inquiry).success, true);
    assert.equal(inquiryInput.safeParse({ ...inquiry, email: "ana" }).success, false);
    assert.equal(inquiryInput.safeParse({ ...inquiry, message: "x".repeat(2001) }).success, false);
  });
});

describe("failure text", () => {
  it("shows only the messages our own database functions raise", (context) => {
    context.mock.method(console, "error", () => undefined);
    assert.equal(dbErrorMessage("t", { code: "P0001", message: "SLOT_TAKEN: That time is taken." }, "Failed."), "That time is taken.");
    assert.equal(dbErrorMessage("t", { code: "42501", message: 'new row violates row-level security policy for table "customers"' }, "Failed."), "Failed.");
    assert.equal(dbErrorMessage("t", { code: "23505", message: 'duplicate key value violates unique constraint "x"' }, "Failed."), "A record with these details already exists.");
    assert.equal(dbErrorMessage("t", null, "Failed."), "Failed.");
  });

  it("treats typed wildcards as text", () => {
    assert.equal(likeLiteral("100%_a\\b"), "100\\%\\_a\\\\b");
  });
});
