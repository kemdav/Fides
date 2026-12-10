import assert from "node:assert/strict";
import { test } from "node:test";
import { logError, logInfo, logWarn } from "../log.ts";

test("emits one JSON record at the corresponding console level", (t) => {
  const info = t.mock.method(console, "info", () => {});
  const warn = t.mock.method(console, "warn", () => {});
  const error = t.mock.method(console, "error", () => {});

  logInfo("mail.sent.smtp");
  logWarn("mail.attachment-skipped", { code: "ENOENT" });
  logError("booking.submit", { code: "23505" });

  const records = [
    { calls: info.mock.calls, level: "info", event: "mail.sent.smtp" },
    { calls: warn.mock.calls, level: "warn", event: "mail.attachment-skipped", code: "ENOENT" },
    { calls: error.mock.calls, level: "error", event: "booking.submit", code: "23505" },
  ];
  for (const { calls, ...expected } of records) {
    assert.equal(calls.length, 1);
    const args = calls[0]?.arguments;
    assert.ok(args?.length === 1);
    const [line] = args;
    assert.ok(typeof line === "string");
    const record: unknown = JSON.parse(line);
    assert.ok(record && typeof record === "object" && "timestamp" in record);
    assert.ok(typeof record.timestamp === "string");
    assert.equal(new Date(record.timestamp).toISOString(), record.timestamp);
    assert.deepEqual(record, { timestamp: record.timestamp, ...expected });
  }
});

test("excludes arbitrary error data and does not read code getters", (t) => {
  const error = t.mock.method(console, "error", () => {});
  const detail = "Avery Cruz, avery@example.test, +63 917 100 0001";
  const cause = new Error("https://example.test/reset?token=private-value");
  const failure = Object.assign(new Error(detail, { cause }), {
    name: detail,
    code: "PRIVATE_VALUE",
    details: { address: "12 Private Lane" },
  });
  const unexpected = {
    get code(): string {
      return detail;
    },
  };
  const codeGetter = t.mock.getter(unexpected, "code");

  logError("test.failure", failure);
  logError("test.failure", detail);
  logError("test.failure", unexpected);

  assert.equal(codeGetter.mock.callCount(), 0);
  assert.equal(error.mock.callCount(), 3);
  for (const { arguments: args } of error.mock.calls) {
    const [line] = args;
    assert.ok(typeof line === "string");
    const record: unknown = JSON.parse(line);
    assert.ok(record && typeof record === "object" && "timestamp" in record);
    assert.deepEqual(record, { timestamp: record.timestamp, level: "error", event: "test.failure" });
  }
});
