import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeQrPassExpiry,
  evaluateQrPassState,
  formatQrPassExpiry,
  QR_PASS_GRACE_HOURS,
} from "../../features/qr-passes/model.ts";

describe("one-time qr pass helpers", () => {
  it("computes expiry at least 24h after both appointment end and issuance", () => {
    const issued = "2026-12-08T01:00:00.000Z";
    const futureEnd = "2026-12-15T06:00:00.000Z";
    const futureExpiry = computeQrPassExpiry(futureEnd, issued);
    assert.equal(futureExpiry, "2026-12-16T06:00:00.000Z");

    const pastEnd = "2026-12-07T01:00:00.000Z";
    const fallbackExpiry = computeQrPassExpiry(pastEnd, issued);
    assert.equal(
      Date.parse(fallbackExpiry) - Date.parse(issued),
      QR_PASS_GRACE_HOURS * 60 * 60 * 1000
    );

    const invalidEndExpiry = computeQrPassExpiry("not-a-date", issued);
    assert.equal(invalidEndExpiry, fallbackExpiry);
  });

  it("evaluates active, used, and expired pass states accurately", () => {
    const now = new Date("2026-12-09T04:00:00.000Z");
    assert.equal(
      evaluateQrPassState({ expiresAt: "2026-12-10T04:00:00.000Z", usedAt: null }, now),
      "active"
    );
    assert.equal(
      evaluateQrPassState({ expiresAt: "2026-12-10T04:00:00.000Z", usedAt: "2026-12-09T03:00:00.000Z" }, now),
      "used"
    );
    assert.equal(
      evaluateQrPassState({ expiresAt: "2026-12-09T04:00:00.000Z", usedAt: null }, now),
      "expired"
    );
    assert.equal(
      evaluateQrPassState({ expiresAt: "2026-12-08T04:00:00.000Z", usedAt: null }, now),
      "expired"
    );
  });

  it("formats expiry timestamps safely in the requested timezone", () => {
    const formatted = formatQrPassExpiry("2026-12-10T06:30:00.000Z", "Asia/Manila");
    assert.ok(formatted.includes("Dec 10"));
    assert.equal(formatQrPassExpiry("invalid-date"), "");
  });
});
