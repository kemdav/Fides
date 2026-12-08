import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { toInboxItem } from "../../features/user-notifications/model.ts";
import { inboxInput } from "../../features/user-notifications/schema.ts";

const row = (type: string, payload: unknown, read_at: string | null = null) => ({ id: "n1", type, payload, read_at, created_at: "2026-12-06T01:00:00Z" });
const booking = { appointmentId: "a1", customerName: "Ana", startsAt: "2026-12-10T02:30:00Z", timezone: "Asia/Manila" };

describe("notification wording", () => {
  it("names the customer and the local time, and links the team to the booking", () => {
    const item = toInboxItem(row("booking_new", booking), "team");
    assert.equal(item.title, "New online booking");
    assert.equal(item.description, "Ana booked Dec 10, 10:30 AM.");
    assert.deepEqual(item.target, { kind: "booking", id: "a1" });
    assert.equal(item.unread, true);
  });

<<<<<<< HEAD
  it("speaks to the customer and exposes the booking for the customer workspace", () => {
    const item = toInboxItem(row("booking_cancelled", booking, "2026-12-06T02:00:00Z"), "customer");
    assert.equal(item.description, "Your appointment on Dec 10, 10:30 AM was cancelled.");
    assert.deepEqual(item.target, { kind: "booking", id: "a1" });
=======
  it("speaks to the customer and links to their own booking", () => {
    const item = toInboxItem(row("booking_cancelled", booking, "2026-12-06T02:00:00Z"), "customer");
    assert.equal(item.description, "Your appointment on Dec 10, 10:30 AM was cancelled.");
    assert.deepEqual(item.target, { kind: "own-booking", id: "a1" });
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577
    assert.equal(item.unread, false);
  });

  it("opens an inquiry and shows money in pesos", () => {
    assert.deepEqual(toInboxItem(row("inquiry_new", { inquiryId: "i1", senderName: "Bo", topic: "Hours" }), "team").target, { kind: "inquiry", id: "i1" });
    assert.equal(toInboxItem(row("payment_received", { amountCents: 150050 }), "customer").description, "We received ₱1,500.50.");
  });

  it("survives unknown types and damaged payloads", () => {
    for (const type of ["something_new", "constructor", "__proto__"]) assert.equal(toInboxItem(row(type, null), "team").title, "Update", type);
    const damaged = toInboxItem(row("booking_new", { startsAt: "soon", timezone: 7, customerName: 3 }), "team");
    assert.equal(damaged.description, "A customer booked an appointment.");
    assert.equal(toInboxItem(row("booking_new", { ...booking, timezone: "Mars/Base" }), "team").description, "Ana booked Dec 10, 10:30 AM.");
  });
});

describe("inbox request", () => {
  it("refuses other audiences and unbounded pages", () => {
    assert.equal(inboxInput.safeParse({ slug: "bella-vita", audience: "team" }).success, true);
    assert.equal(inboxInput.safeParse({ slug: "bella-vita", audience: "admin" }).success, false);
    assert.equal(inboxInput.safeParse({ slug: "bella-vita", audience: "team", limit: 5000 }).success, false);
  });
});
