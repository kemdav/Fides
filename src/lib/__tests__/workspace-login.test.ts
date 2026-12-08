import assert from "node:assert/strict";
import { test } from "node:test";
import { tenantLoginPath, workspaceDashboardRedirect, workspaceSlugFromDashboardPath } from "../tenant/login-path.ts";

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
