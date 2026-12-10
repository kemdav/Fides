import assert from "node:assert/strict";
import { test } from "node:test";
import { GET } from "../../app/api/health/route.ts";

test("the uptime probe returns an uncached Fides liveness response", async () => {
  const response = GET();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const body: unknown = await response.json();
  assert.ok(body && typeof body === "object" && "timestamp" in body && typeof body.timestamp === "string");
  assert.equal(new Date(body.timestamp).toISOString(), body.timestamp);
  assert.deepEqual(body, { status: "ok", service: "fides", timestamp: body.timestamp });
});
