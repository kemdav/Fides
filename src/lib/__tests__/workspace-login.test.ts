import assert from "node:assert/strict";
import { test } from "node:test";
import {
  isStorefrontBookingPath,
  storefrontBookingLoginPath,
  storefrontBookingReturnRedirect,
  tenantLoginPath,
  workspaceDashboardRedirect,
  workspaceSlugFromDashboardPath,
} from "../tenant/login-path.ts";

test("workspace login preserves the requested dashboard page and query", () => {
  const target = "/bella-vita/dashboard/appointments?view=list";
  assert.equal(workspaceDashboardRedirect(target, "bella-vita"), target);
  assert.equal(new URL(tenantLoginPath("bella-vita", target), "https://example.test").searchParams.get("redirect"), target);
  assert.equal(workspaceSlugFromDashboardPath(target), "bella-vita");
  assert.equal(workspaceSlugFromDashboardPath("/bella-vita/dashboarding"), undefined);
  assert.equal(workspaceSlugFromDashboardPath("/dashboard"), undefined);
});

test("workspace login keeps the redirect inside the selected workspace dashboard", () => {
  for (const target of [
    "/another-tenant/dashboard",
    "https://example.test/bella-vita/dashboard",
    "//example.test/bella-vita/dashboard",
    "/bella-vita/dashboard/../../another-tenant/dashboard",
    "/bella-vita/dashboard/%2e%2e/login",
    "/bella-vita/appointments",
  ]) {
    assert.equal(workspaceDashboardRedirect(target, "bella-vita"), "/bella-vita/dashboard");
  }
});

test("storefront booking login preserves same-tenant booking return paths and blocks external redirects", () => {
  const resumeTarget = "/bella-vita/book?resume=1&checkout=1";
  assert.equal(storefrontBookingReturnRedirect(resumeTarget, "bella-vita"), resumeTarget);
  assert.equal(isStorefrontBookingPath(resumeTarget, "bella-vita"), true);
  assert.equal(isStorefrontBookingPath("/bella-vita/dashboard", "bella-vita"), false);
  const loginUrl = new URL(storefrontBookingLoginPath("bella-vita", resumeTarget), "https://example.test");
  assert.equal(loginUrl.pathname, "/bella-vita/login");
  assert.equal(loginUrl.searchParams.get("audience"), "customer");
  assert.equal(loginUrl.searchParams.get("redirect"), resumeTarget);

  for (const unsafe of [
    "/other-shop/book?resume=1",
    "/bella-vita/dashboard",
    "//evil.example/bella-vita/book",
    "/bella-vita/book/../../dashboard",
  ]) {
    assert.equal(storefrontBookingReturnRedirect(unsafe, "bella-vita"), "/bella-vita/book");
  }
});
