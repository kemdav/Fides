import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isBookingLinkRoute,
  isWorkspaceUtilityRoute,
  resolveSuspendedRouteAction,
  suspendedWorkspacePath,
} from "../merchant/tenant-status.ts";

describe("suspended tenant route guards", () => {
  const slug = "bella-vita";

  it("allows the suspended page and workspace login without redirecting", () => {
    assert.equal(resolveSuspendedRouteAction(slug, "/bella-vita/suspended"), "allow");
    assert.equal(resolveSuspendedRouteAction(slug, "/bella-vita/suspended/"), "allow");
    assert.equal(resolveSuspendedRouteAction(slug, "/bella-vita/login"), "allow");
    assert.equal(resolveSuspendedRouteAction(slug, "/bella-vita/login/"), "allow");
    assert.equal(suspendedWorkspacePath(slug), "/bella-vita/suspended");
  });

  it("limits subscription billing to the authenticated owner", () => {
    assert.equal(
      resolveSuspendedRouteAction(slug, "/bella-vita/dashboard/settings/subscription"),
      "owner-billing-only",
    );
    assert.equal(
      resolveSuspendedRouteAction(slug, "/bella-vita/dashboard/settings/subscription/"),
      "owner-billing-only",
    );
  });

  it("redirects storefront, customer portal, and other dashboard routes to the suspended page", () => {
    for (const path of [
      "/bella-vita",
      "/bella-vita/",
      "/bella-vita/about",
      "/bella-vita/contact",
      "/bella-vita/services",
      "/bella-vita/book",
      "/bella-vita/register",
      "/bella-vita/forgot-password",
      "/bella-vita/customer/dashboard",
      "/bella-vita/dashboard",
      "/bella-vita/dashboard/appointments",
      "/bella-vita/dashboard/availability",
      "/bella-vita/dashboard/inquiries",
      "/bella-vita/dashboard/payments",
      "/bella-vita/dashboard/reports",
      "/bella-vita/dashboard/reports/bir",
      "/bella-vita/dashboard/services",
      "/bella-vita/dashboard/settings/booking",
      "/bella-vita/dashboard/settings/website",
    ]) {
      assert.equal(resolveSuspendedRouteAction(slug, path), "redirect", path);
    }
  });
});

describe("unpublished storefront workspace route bypass", () => {
  const slug = "bella-vita";

  it("keeps dashboard, login, forgot-password, and suspended accessible when unpublished", () => {
    for (const path of [
      "/bella-vita/login",
      "/bella-vita/forgot-password",
      "/bella-vita/suspended",
      "/bella-vita/dashboard",
      "/bella-vita/dashboard/settings/website",
    ]) {
      assert.equal(isWorkspaceUtilityRoute(slug, path), true, path);
    }
  });

  it("treats storefront and customer routes as gated when unpublished", () => {
    for (const path of [
      "/bella-vita",
      "/bella-vita/",
      "/bella-vita/about",
      "/bella-vita/contact",
      "/bella-vita/services",
      "/bella-vita/book",
      "/bella-vita/register",
      "/bella-vita/customer",
      "/bella-vita/customer/bookings",
    ]) {
      assert.equal(isWorkspaceUtilityRoute(slug, path), false, path);
    }
  });
});

describe("manage booking link", () => {
  it("stays open while a website is offline, and nothing else under it does", () => {
    assert.equal(isBookingLinkRoute("bella-vita", "/bella-vita/booking/5f0c2f6e-1111-4222-8333-123456789abc"), true);
    for (const path of ["/bella-vita/booking", "/bella-vita/book", "/bella-vita/services", "/other/booking/abc", "/bella-vita/booking/abc/more", ""]) {
      assert.equal(isBookingLinkRoute("bella-vita", path), false, path);
    }
  });
});
