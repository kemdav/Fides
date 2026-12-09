import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { bookingGroupOf, selfServiceFor } from "../../features/customer-appointments/model.ts";
import { bookingTargetSchema } from "../../features/customer-appointments/schema.ts";
import { signupDetailsSchema } from "../../features/customer-signup/schema.ts";

const now = new Date("2026-12-08T00:00:00Z");
const rules = { open: true, cancellationWindowHours: 24, rescheduleWindowHours: 48, now };
const id = "11111111-1111-4111-8111-111111111111";

describe("a customer's own booking", () => {
  it("offers each change only outside its time limit", () => {
    const soon = selfServiceFor({ ...rules, status: "confirmed", startsAt: "2026-12-09T12:00:00Z" });
    assert.equal(soon.canCancel, true);
    assert.equal(soon.canReschedule, false);
    assert.ok(soon.notice);
  });

  it("offers nothing for a finished booking or a closed business", () => {
    assert.equal(selfServiceFor({ ...rules, status: "completed", startsAt: "2026-12-20T00:00:00Z" }).canCancel, false);
    assert.equal(selfServiceFor({ ...rules, open: false, status: "confirmed", startsAt: "2026-12-20T00:00:00Z" }).canCancel, false);
  });

  it("files a visit nobody closed off under past once it is over", () => {
    assert.equal(bookingGroupOf("confirmed", "2026-12-07T00:00:00Z", now), "past");
    assert.equal(bookingGroupOf("confirmed", "2026-12-09T00:00:00Z", now), "upcoming");
  });

  it("is named by a link token or an id, never both", () => {
    assert.equal(bookingTargetSchema.safeParse({ slug: "bella-vita", token: id }).success, true);
    assert.equal(bookingTargetSchema.safeParse({ slug: "bella-vita", token: id, appointmentId: id }).success, false);
    assert.equal(bookingTargetSchema.safeParse({ slug: "bella-vita", tenantId: id }).success, false);
  });
});

describe("customer sign-up details", () => {
  const details = { slug: "bella-vita", fullName: "Sam Cruz", email: " Sam@Example.test ", password: "Abcdefg1", confirmPassword: "Abcdefg1" };

  it("tidies the email and keeps a strong password", () => {
    const parsed = signupDetailsSchema.safeParse(details);
    assert.equal(parsed.success && parsed.data.email, "sam@example.test");
  });

  it("refuses a weak or mistyped password", () => {
    assert.equal(signupDetailsSchema.safeParse({ ...details, password: "abcdefgh", confirmPassword: "abcdefgh" }).success, false);
    assert.equal(signupDetailsSchema.safeParse({ ...details, confirmPassword: "Abcdefg2" }).success, false);
  });
});
