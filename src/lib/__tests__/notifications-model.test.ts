import assert from "node:assert/strict";
import { test } from "node:test";
import { attentionFrom, mailPayloads } from "../../features/notifications/model.ts";

test("the bell lists only what needs attention, with a total", () => {
  const empty = attentionFrom({ verification: 0, payments: 0, overdue: 0, support: 0 });
  assert.deepEqual([empty.items.length, empty.total], [0, 0]);

  const some = attentionFrom({ verification: 2, payments: 1, overdue: 0, support: 0 });
  assert.deepEqual(some.items.map((item) => item.key), ["verification", "payments"]);
  assert.equal(some.total, 3);
  assert.equal(some.items[1]?.detail, "1 payment waiting for verification");
});

test("a queued email must carry what its template needs", () => {
  assert.ok(mailPayloads.payment_rejected.safeParse({ invoice_number: "INV-1", reason: "No match." }).success);
  assert.ok(!mailPayloads.payment_rejected.safeParse({ invoice_number: "INV-1" }).success);
  assert.ok(mailPayloads.account_restored.safeParse({}).success);
});
