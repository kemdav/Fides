import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { appointmentCopy, isAppointmentEmail } from "../../features/user-notifications/appointment-email-model.ts";
import type { AppointmentDetails } from "../../features/user-notifications/appointment-email-model.ts";
import { workspacePath } from "../../features/user-notifications/delivery-model.ts";
import { bookingContactSchema } from "../validations/booking.ts";

const details: AppointmentDetails = {
  id: "11111111-1111-4111-8111-111111111111",
  status: "confirmed",
  startsAt: "2026-12-08T01:00:00Z",
  timezone: "Asia/Manila",
  totalCents: 65000,
  services: ["Signature haircut"],
  staffName: "Marco Reyes",
  branchName: null,
  address: "142 Leviste Street",
  phone: null,
  brandColor: null,
  secondaryColor: null,
  accentColor: null,
  typography: null,
};

describe("appointment emails", () => {
  it("shows the visit in the business's time and leaves out what is unknown", () => {
    const copy = appointmentCopy("booking_confirmed", details);
    assert.ok(copy);
    assert.match(copy.body, /Dec 8, 2026, 9:00\sAM/);
    assert.deepEqual(copy.rows.map(([label]) => label), ["Service", "When", "With", "Total", "Address"]);
  });

  it("sends the check-in code only for a visit that is on", () => {
    assert.equal(appointmentCopy("booking_confirmed", details)?.checkInCode, details.id);
    assert.equal(appointmentCopy("booking_reminder", details)?.checkInCode, details.id);
    assert.equal(appointmentCopy("booking_cancelled", details)?.checkInCode, null);
    assert.equal(appointmentCopy("booking_received", { ...details, status: "pending_approval" })?.checkInCode, null);
    // cancelled between queueing and sending
    assert.equal(appointmentCopy("booking_confirmed", { ...details, status: "cancelled" })?.checkInCode, null);
  });

  it("leaves other notices to the short email", () => {
    assert.equal(isAppointmentEmail("waitlist_slot"), false);
    assert.equal(appointmentCopy("payment_received", details), null);
  });

  it("sends a guest to the storefront, not a page that needs an account", () => {
    assert.equal(workspacePath({ audience: "customer", business_slug: "bella-vita", guest: true }), "/bella-vita");
  });

  it("checks a visitor's details", () => {
    const good = { customerName: "Bea Flores", customerEmail: " bea@example.test ", customerPhone: "+63 917 555 0000" };
    assert.equal(bookingContactSchema.parse(good).customerEmail, "bea@example.test");
    assert.equal(bookingContactSchema.safeParse({ ...good, customerPhone: "call me" }).success, false);
    assert.equal(bookingContactSchema.safeParse({ ...good, customerName: "  " }).success, false);
  });
});
