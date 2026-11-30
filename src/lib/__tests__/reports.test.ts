import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { quarterRange, quarterState } from "../../features/reports/model.ts";

describe("bir quarters", () => {
  it("covers each quarter of the chosen year", () => {
    assert.deepEqual(quarterRange(2027, 1), { start: "2027-01-01", end: "2027-03-31" });
    assert.deepEqual(quarterRange(2026, 4), { start: "2026-10-01", end: "2026-12-31" });
  });

  it("knows which quarters are over, running or still to come", () => {
    assert.equal(quarterState(2026, 3, "2026-11-30"), "closed");
    assert.equal(quarterState(2026, 4, "2026-12-31"), "current");
    assert.equal(quarterState(2026, 4, "2027-01-01"), "closed");
    assert.equal(quarterState(2027, 2, "2027-01-01"), "upcoming");
  });
});
