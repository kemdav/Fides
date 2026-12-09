import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { unsubscribeUrls, wordsFor, workspacePath } from "../../features/user-notifications/delivery-model.ts";
import type { Delivery } from "../../features/user-notifications/delivery-model.ts";
import { defaultChannels, topicsFor } from "../../features/user-notifications/preferences.ts";
import { preferencesInput, unsubscribeInput } from "../../features/user-notifications/schema.ts";

const queued: Delivery = {
  id: "d1", audience: "customer", type: "payment_received", payload: { amountCents: 145000 },
  attempts: 1, destination: "bea@example.test", recipient_name: "Bea", business_name: "Bella Vita", business_slug: "bella-vita",
  guest: false,
  tenant_id: "t1",
};

describe("notification settings", () => {
  it("emails customers by default and not the team", () => {
    assert.deepEqual(defaultChannels("customer"), { inApp: true, email: true });
    assert.deepEqual(defaultChannels("team"), { inApp: true, email: false });
  });

  it("does not offer inquiries to service staff", () => {
    assert.deepEqual(topicsFor("team", "staff").map((info) => info.topic), ["bookings", "visits"]);
    assert.equal(topicsFor("team", "owner").length, 3);
  });

  it("rejects unknown topics", () => {
    const choices = [{ topic: "marketing", inApp: true, email: true }];
    assert.equal(preferencesInput.safeParse({ slug: "bella-vita", audience: "customer", choices }).success, false);
  });
});

describe("notification email", () => {
  it("says the same as the bell", () => {
    assert.deepEqual(wordsFor(queued), { title: "Payment received", description: "We received ₱1,450.00." });
  });

  it("builds the unsubscribe page and one-click addresses", () => {
    const urls = unsubscribeUrls("https://fides.test/", { token: "11111111-1111-4111-8111-111111111111", topic: "bookings" });
    assert.equal(urls.page, "https://fides.test/unsubscribe?token=11111111-1111-4111-8111-111111111111&topic=bookings");
    assert.equal(urls.oneClick, "https://fides.test/api/unsubscribe?token=11111111-1111-4111-8111-111111111111&topic=bookings");
    assert.equal(unsubscribeInput.safeParse({ token: "guess", topic: "bookings" }).success, false);
  });

  it("links each audience to its own side", () => {
    assert.equal(workspacePath(queued), "/bella-vita/customer/dashboard");
    assert.equal(workspacePath({ ...queued, audience: "team" }), "/bella-vita/dashboard");
  });
});
