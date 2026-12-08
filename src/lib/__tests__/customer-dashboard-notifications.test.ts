import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { mapCustomerNotification } from "../../features/customer-dashboard/notifications-model.ts";

describe("customer dashboard notifications", () => {
  it("uses stored notification copy and identifies unread appointment updates", () => {
    const notification = mapCustomerNotification({
      id: "00000000-0000-4000-8000-000000000001",
      type: "customer_appointment_pending",
      payload: {
        title: "Appointment request received",
        message: "Your appointment is awaiting confirmation.",
      },
      read_at: null,
      created_at: "2026-12-09T01:00:00.000Z",
    });

    assert.equal(notification.title, "Appointment request received");
    assert.equal(notification.description, "Your appointment is awaiting confirmation.");
    assert.equal(notification.unread, true);
    assert.equal(notification.appointmentId, null);
    assert.equal(notification.icon, "clock");
  });

  it("provides safe copy for unknown notification types", () => {
    const notification = mapCustomerNotification({
      id: "00000000-0000-4000-8000-000000000002",
      type: "future_notification",
      payload: {},
      read_at: "2026-12-09T01:00:00.000Z",
      created_at: "2026-12-09T00:00:00.000Z",
    });

    assert.equal(notification.title, "New update");
    assert.equal(notification.description, "You have a new update.");
    assert.equal(notification.unread, false);
  });

  it("uses fallback copy for malformed notification payloads", () => {
    const notification = mapCustomerNotification({
      id: "00000000-0000-4000-8000-000000000003",
      type: "customer_appointment_pending",
      payload: { title: 42 },
      read_at: null,
      created_at: "2026-12-09T01:00:00.000Z",
    });
    assert.equal(notification.title, "Appointment request received");
    assert.equal(notification.appointmentId, null);
    assert.equal(notification.unread, true);
  });
});
