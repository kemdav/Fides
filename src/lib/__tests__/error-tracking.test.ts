import assert from "node:assert/strict";
import { test } from "node:test";
import { onRequestError } from "../../instrumentation.ts";
import { reportError } from "../error-tracking.ts";

const dsn = "https://0123456789abcdef0123456789abcdef@o123.ingest.us.sentry.io/456";

test("the Next.js hook sends only fixed metadata and allowlisted diagnostic codes", async (t) => {
  const previousEnv = process.env;
  t.after(() => { process.env = previousEnv; });
  process.env = { ...previousEnv, NODE_ENV: "production", SENTRY_DSN: dsn, ERROR_TRACKING_ENVIRONMENT: "staging" };
  t.mock.method(console, "error", () => {});
  const transport = t.mock.method(globalThis, "fetch", () => Promise.resolve(new Response(null, { status: 200 })));

  const error = Object.assign(new Error("secret-value"), { code: "23505", details: "private@example.test" });
  await onRequestError(error, {
    path: "/customers/private@example.test?token=secret-value",
    method: "POST",
    headers: { authorization: "Bearer secret-value" },
  }, { routerKind: "App Router", routePath: "/customers/[id]", routeType: "action", revalidateReason: undefined });

  const call = transport.mock.calls[0];
  assert.ok(call);
  assert.equal(transport.mock.callCount(), 1);
  const [destination, options] = call.arguments;
  assert.equal(String(destination), "https://o123.ingest.us.sentry.io/api/456/envelope/?sentry_key=0123456789abcdef0123456789abcdef");
  assert.equal(options?.redirect, "error");
  const body = options?.body;
  assert.ok(typeof body === "string");
  assert.doesNotMatch(body, /secret-value|private@example|authorization|customers|stack/);
  const [headerLine, itemLine, eventLine] = body.split("\n");
  assert.ok(headerLine && itemLine && eventLine);
  const header: unknown = JSON.parse(headerLine);
  assert.ok(header && typeof header === "object" && "event_id" in header && typeof header.event_id === "string");
  assert.match(header.event_id, /^[a-f0-9]{32}$/);
  assert.equal(itemLine, '{"type":"event"}');
  const event: unknown = JSON.parse(eventLine);
  assert.ok(event && typeof event === "object" && "timestamp" in event && typeof event.timestamp === "string");
  assert.equal(new Date(event.timestamp).toISOString(), event.timestamp);
  assert.deepEqual(event, {
    event_id: header.event_id,
    timestamp: event.timestamp,
    platform: "javascript",
    level: "error",
    environment: "staging",
    message: "next.error.action",
    fingerprint: ["next.error.action", "23505"],
    tags: { code: "23505" },
  });
});

test("error tracking skips unconfigured or invalid destinations and contains transport failures", async (t) => {
  t.mock.method(console, "error", () => {});
  const warnings = t.mock.method(console, "warn", () => {});
  const transport = t.mock.method(globalThis, "fetch", () => Promise.reject(new Error("private transport details")));

  assert.equal(await reportError(undefined, undefined, "route"), false);
  assert.equal(await reportError(dsn.replace("sentry.io", "sentry.io.invalid"), "staging", "route"), false);
  assert.equal(transport.mock.callCount(), 0);

  assert.equal(await reportError(dsn, "staging", "route"), false);
  assert.equal(transport.mock.callCount(), 1);
  assert.match(String(warnings.mock.calls[1]?.arguments[0]), /error-tracking\.delivery-failed/);
  assert.doesNotMatch(String(warnings.mock.calls[1]?.arguments[0]), /private transport details/);
});
