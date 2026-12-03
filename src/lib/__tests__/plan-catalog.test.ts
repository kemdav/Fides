import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { currentPlanCode, defaultPlanCode, FALLBACK_TIERS, limitLines, toPublicPlan, withLimits } from "../plans/catalog.ts";

const plans = FALLBACK_TIERS.map(toPublicPlan);

describe("public plan catalog", () => {
  it("defines the three canonical tiers with PHP pricing", () => {
    assert.deepEqual(
      plans.map(({ code, name, price }) => ({ code, name, price })),
      [
        { code: "basic", name: "Basic", price: 499 },
        { code: "business", name: "Business", price: 1499 },
        { code: "enterprise", name: "Enterprise", price: 2999 },
      ]
    );
  });

  it("words the enforced limits, with unlimited for an empty one", () => {
    assert.deepEqual(limitLines({ staff: 15, appointments: 1000, branches: 1 }), ["Up to 15 staff accounts", "Up to 1,000 bookings a month", "1 location"]);
    assert.deepEqual(limitLines({ staff: null, appointments: null, branches: 5 }), ["Unlimited staff accounts", "Unlimited bookings", "5 locations"]);
  });

  it("puts the limits after an Everything in line, or first without one", () => {
    const limits = { staff: 5, appointments: null, branches: 1 };
    const builds = withLimits({ code: "b", name: "B", price_cents: 1, description: "", features: ["Everything in Basic", "AI"] }, limits);
    assert.deepEqual(builds.features, ["Everything in Basic", ...limitLines(limits), "AI"]);
    const alone = withLimits({ code: "a", name: "A", price_cents: 1, description: "", features: ["Booking"] }, limits);
    assert.deepEqual(alone.features, [...limitLines(limits), "Booking"]);
    assert.deepEqual(withLimits(alone, undefined), alone);
  });

  it("turns an 'Everything in' feature into the includes heading", () => {
    const plan = toPublicPlan({ code: "business", name: "Business", price_cents: 149900, description: "", features: ["Everything in Basic", "AI assistant"] });
    assert.equal(plan.price, 1499);
    assert.equal(plan.includes, "(Includes all Basic features, plus:)");
    assert.deepEqual(plan.features, ["AI assistant"]);
  });

  it("keeps every feature of a plan that builds on nothing, including one with none", () => {
    const row = { code: "solo", name: "Solo", price_cents: 100, description: "", features: ["Booking"] };
    assert.deepEqual(toPublicPlan(row).features, ["Booking"]);
    assert.equal(toPublicPlan({ ...row, features: [] }).includes, null);
  });

  it("preselects Business, or the first plan when there is no Business tier", () => {
    assert.equal(defaultPlanCode(plans), "business");
    assert.equal(defaultPlanCode(plans.filter((plan) => plan.code !== "business")), "basic");
  });

  it("maps plan codes saved in old registration drafts", () => {
    assert.equal(currentPlanCode("starter", plans), "basic");
    assert.equal(currentPlanCode("professional", plans), "business");
    assert.equal(currentPlanCode("enterprise", plans), "enterprise");
    assert.equal(currentPlanCode("removed-tier", plans), "business");
  });
});
