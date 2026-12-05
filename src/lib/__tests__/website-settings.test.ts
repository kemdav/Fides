import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolveVisibilityTransition } from "../../components/merchant/website-settings/types.ts";

describe("website visibility transition", () => {
  it("detects taking a live website offline", () => {
    assert.equal(resolveVisibilityTransition(true, false), "going-offline");
  });

  it("detects publishing an offline website online", () => {
    assert.equal(resolveVisibilityTransition(false, true), "going-online");
  });

  it("treats matching saved and draft visibility as unchanged", () => {
    assert.equal(resolveVisibilityTransition(true, true), "unchanged");
    assert.equal(resolveVisibilityTransition(false, false), "unchanged");
  });
});
