import assert from "node:assert/strict";
import { test } from "node:test";
import { formatQuantity, signedQuantity, stockStatus, stockValueCents } from "../../features/inventory/model.ts";
import { stockChangeInput, suppliesInput, transferInput } from "../../features/inventory/schema.ts";

const ID = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

test("stock is low at its reorder level, short below zero, and never low without a level", () => {
  assert.equal(stockStatus(10, 10), "low");
  assert.equal(stockStatus(10.5, 10), "ok");
  assert.equal(stockStatus(0, 0), "ok");
  assert.equal(stockStatus(-2, 0), "short");
});

test("stock value counts what is on hand at cost and ignores a shortage", () => {
  assert.equal(stockValueCents([{ quantity: 2.5, unitCostCents: 400 }, { quantity: -3, unitCostCents: 1000 }]), 1000);
});

test("quantities show up to three decimals and changes carry a sign", () => {
  assert.equal(formatQuantity(12.5), "12.5");
  assert.equal(formatQuantity(0.1234), "0.123");
  assert.equal(formatQuantity(1500), "1,500");
  assert.equal(signedQuantity(5), "+5");
  assert.equal(signedQuantity(-0.5), "−0.5");
});

const change = { branchId: ID, itemId: OTHER, unitCostCents: null, note: "" };

test("a delivery must add stock, an adjustment needs a reason, and a count cannot be negative", () => {
  assert.equal(stockChangeInput.safeParse({ ...change, kind: "receive", quantity: 0 }).success, false);
  assert.equal(stockChangeInput.safeParse({ ...change, kind: "receive", quantity: 2.5 }).success, true);
  assert.equal(stockChangeInput.safeParse({ ...change, kind: "adjust", quantity: -1 }).success, false);
  assert.equal(stockChangeInput.safeParse({ ...change, kind: "adjust", quantity: -1, note: "broken" }).success, true);
  assert.equal(stockChangeInput.safeParse({ ...change, kind: "count", quantity: -1 }).success, false);
  assert.equal(stockChangeInput.safeParse({ ...change, kind: "count", quantity: 0.0001 }).success, false);
});

test("a transfer goes to another branch, and a service lists each supply once", () => {
  assert.equal(transferInput.safeParse({ itemId: ID, fromBranchId: OTHER, toBranchId: OTHER, quantity: 1, note: "" }).success, false);
  assert.equal(transferInput.safeParse({ itemId: ID, fromBranchId: ID, toBranchId: OTHER, quantity: 1, note: "" }).success, true);
  assert.equal(suppliesInput.safeParse({ serviceId: ID, supplies: [{ itemId: OTHER, quantity: 1 }, { itemId: OTHER, quantity: 2 }] }).success, false);
  assert.equal(suppliesInput.safeParse({ serviceId: ID, supplies: [] }).success, true);
});
