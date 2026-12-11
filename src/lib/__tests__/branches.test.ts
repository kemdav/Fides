import assert from "node:assert/strict";
import { test } from "node:test";
import { accessLabel, allowanceLabel, branchAllowance, resolveSelectedBranch, scopeBranches, type Branch } from "../../features/branches/model.ts";

const base = { activeCount: 1, tierLimit: 1, addOnBranches: 0, hasMultipleFeature: false, hasPlan: true };
const branch = (id: string, active = true, isDefault = false): Branch => ({ id, name: id, address: null, phone: null, email: null, active, isDefault });

test("a plan without multiple branches cannot add a second one", () => {
  const result = branchAllowance(base);
  assert.equal(result.canAdd, false);
  assert.equal(result.blockedReason, "not_in_plan");
});

test("add-on branches raise the tier limit", () => {
  const result = branchAllowance({ ...base, addOnBranches: 1 });
  assert.equal(result.limit, 2);
  assert.equal(result.canAdd, true);
  assert.equal(branchAllowance({ ...base, activeCount: 2, addOnBranches: 1 }).blockedReason, "limit");
});

test("a null tier limit is unlimited and a missing plan is never locked out", () => {
  assert.equal(branchAllowance({ ...base, activeCount: 9, tierLimit: null, hasMultipleFeature: true }).canAdd, true);
  assert.equal(branchAllowance({ ...base, activeCount: 5, hasPlan: false }).canAdd, true);
  assert.equal(allowanceLabel({ used: 2, limit: 3 }), "2 of 3 branches in use");
  assert.match(allowanceLabel({ used: 4, limit: null }), /unlimited/);
});

test("the selected branch falls back to the default when the saved one is gone or inactive", () => {
  const all = [branch("main", true, true), branch("a"), branch("b", false)];
  assert.equal(resolveSelectedBranch(all, "a"), "a");
  assert.equal(resolveSelectedBranch(all, "b"), "main");
  assert.equal(resolveSelectedBranch(all, undefined), "main");
  assert.equal(resolveSelectedBranch([], "a"), null);
});

test("a person limited to some branches only gets those, and no limit means every branch", () => {
  const all = [branch("main", true, true), branch("north"), branch("south")];
  assert.deepEqual(scopeBranches(all, null).map((b) => b.id), ["main", "north", "south"]);
  assert.deepEqual(scopeBranches(all, ["south", "gone"]).map((b) => b.id), ["south"]);
  assert.deepEqual(scopeBranches(all, []), []);
});

test("branch access reads as every branch, the branch names, or none left", () => {
  const all = [branch("Main", true, true), branch("North")];
  assert.equal(accessLabel([], all), "All branches");
  assert.equal(accessLabel(["North", "Main"], all), "Main, North");
  assert.equal(accessLabel(["closed"], all), "No active branch");
});
