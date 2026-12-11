import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { draftOf, inputFromDraft, limitLabel, planCodeFrom } from "../../features/plans/model.ts";
import { planInput } from "../../features/plans/schema.ts";

const draft = { ...draftOf(), name: "Studio", price: "999", features: "Everything in Basic\n\n  Priority support " };

describe("plan form", () => {
  it("reads empty limits as unlimited and one feature per line", () => {
    const input = planInput.parse(inputFromDraft({ ...draft, staffLimit: "5" }));
    assert.equal(input.staffLimit, 5);
    assert.equal(input.appointmentLimit, null);
    assert.deepEqual(input.features, ["Everything in Basic", "Priority support"]);
  });

  it("refuses a missing price and limits that are not whole numbers above zero", () => {
    for (const bad of [{ price: "" }, { price: "0" }, { price: "9.999" }, { staffLimit: "0" }, { staffLimit: "1.5" }, { branchLimit: "two" }]) {
      assert.equal(planInput.safeParse(inputFromDraft({ ...draft, ...bad })).success, false, JSON.stringify(bad));
    }
  });

  it("refuses a feature line that repeats a limit or option the pricing page adds itself", () => {
    const result = planInput.safeParse(inputFromDraft({ ...draft, features: "Priority support\nAutomated Commission Tracking" }));
    assert.equal(result.success, false);
    assert.match(result.error?.issues[0]?.message ?? "", /commissions option/);
    assert.deepEqual(result.error?.issues[0]?.path, ["features", 1]);
  });

  it("makes a stable code from the name", () => {
    assert.equal(planCodeFrom("  Pro Plus (2027)! "), "pro-plus-2027");
    // accents are dropped, not the letters they sit on
    assert.equal(planCodeFrom("Café Édition"), "cafe-edition");
    assert.equal(planCodeFrom("***"), "");
  });

  it("names limits", () => {
    assert.equal(limitLabel(null, "location"), "Unlimited locations");
    assert.equal(limitLabel(1, "location"), "1 location");
    assert.equal(limitLabel(1000, "booking a month", "bookings a month"), "1,000 bookings a month");
  });
});
