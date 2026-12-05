import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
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
