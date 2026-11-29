import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { hashLinkToken, linkState, newLink } from "../../features/application-updates/link.ts";

const now = new Date("2026-11-01T00:00:00Z");

describe("applicant private link", () => {
  it("is long, random, stored only as a hash and expires after seven days", () => {
    const first = newLink(now);
    const second = newLink(now);
    assert.match(first.token, /^[A-Za-z0-9_-]{43}$/);
    assert.notEqual(first.token, second.token);
    assert.equal(first.tokenHash, hashLinkToken(first.token));
    assert.ok(!first.tokenHash.includes(first.token));
    assert.equal(first.expiresAt, "2026-11-08T00:00:00.000Z");
  });

  it("is open until it expires, then can only be renewed", () => {
    const request = { used_at: null, expires_at: "2026-11-02T00:00:00Z" };
    assert.equal(linkState(request, "changes_requested", now), "open");
    assert.equal(linkState(request, "changes_requested", new Date("2026-11-03T00:00:00Z")), "expired");
  });

  it("is dead once used, unknown, or the application moved on", () => {
    const request = { used_at: null, expires_at: "2026-11-02T00:00:00Z" };
    assert.equal(linkState(null, "changes_requested", now), "invalid");
    assert.equal(linkState({ ...request, used_at: "2026-11-01T00:00:00Z" }, "changes_requested", now), "invalid");
    assert.equal(linkState(request, "pending", now), "invalid");
    assert.equal(linkState(request, "rejected", now), "invalid");
  });
});
