import assert from "node:assert/strict";
import { test } from "node:test";
import { isSitePublic } from "../storefront/visibility.ts";

test("public storefronts require an active tenant and an explicit publish flag", () => {
  assert.equal(isSitePublic("active", true), true);
  for (const flag of [false, null, undefined]) {
    assert.equal(isSitePublic("active", flag), false);
  }
  for (const status of ["pending", "suspended", "archived"]) {
    assert.equal(isSitePublic(status, true), false);
  }
});
