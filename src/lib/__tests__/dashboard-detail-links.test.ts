import test from "node:test";
import assert from "node:assert/strict";
import { dashboardDetailHref, withoutDashboardDetail } from "../merchant/dashboard-detail-links.ts";

test("notification links address booking, payment and inquiry details within the workspace", () => {
  const dashboardPath = "/bella-vita/dashboard";
  assert.equal(dashboardDetailHref(dashboardPath, "booking", "demo-booking-01"), "/bella-vita/dashboard/appointments?openBooking=demo-booking-01");
  assert.equal(dashboardDetailHref(dashboardPath, "payment", "demo-payment-01"), "/bella-vita/dashboard/payments?openPayment=demo-payment-01");
  assert.equal(dashboardDetailHref(dashboardPath, "inquiry", "example?&/"), "/bella-vita/dashboard/inquiries?openInquiry=example%3F%26%2F");
});

test("closing a detail removes only its query parameter and keeps the filter and anchor", () => {
  const pathname = "/bella-vita/dashboard/appointments";
  const searchParams = new URLSearchParams("staff=stylist&openBooking=first&openBooking=second");
  assert.equal(withoutDashboardDetail(pathname, searchParams, "booking", "#schedule"), pathname + "?staff=stylist#schedule");
  assert.equal(searchParams.get("openBooking"), "first");
  assert.equal(withoutDashboardDetail(pathname, new URLSearchParams("openBooking=first"), "booking"), pathname);
});
