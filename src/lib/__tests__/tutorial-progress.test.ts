import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { clampStep, guestTourStorageKey, toLocalValue } from "../../features/tutorial/model.ts";
import { saveTourProgressInput } from "../../features/tutorial/schema.ts";

describe("tutorial progress", () => {
  it("keeps a running tour as its step and a finished one as done", () => {
    assert.equal(toLocalValue({ status: "in_progress", step: 2 }), "2");
    assert.equal(toLocalValue({ status: "completed", step: 2 }), "done");
    assert.equal(toLocalValue({ status: "dismissed", step: 0 }), "done");
  });

  it("clamps a saved step into the tour", () => {
    assert.equal(clampStep(7, 3), 2);
    assert.equal(clampStep(-4, 3), 0);
    assert.equal(clampStep(1.9, 3), 1);
    assert.equal(clampStep(5, 0), 0);
  });

  it("accepts a valid save and rejects a bad slug, tour, status or step", () => {
    const valid = { expectedProfileId: "00000000-0000-0000-0000-000000000001", slug: "bella-vita", tour: "booking", status: "in_progress", step: 1 };
    assert.equal(saveTourProgressInput.safeParse(valid).success, true);
    assert.equal(saveTourProgressInput.safeParse({ ...valid, slug: "Bad Slug" }).success, false);
    assert.equal(saveTourProgressInput.safeParse({ ...valid, tour: "other" }).success, false);
    assert.equal(saveTourProgressInput.safeParse({ ...valid, status: "paused" }).success, false);
    assert.equal(saveTourProgressInput.safeParse({ ...valid, step: 10 }).success, false);
    assert.equal(saveTourProgressInput.safeParse({ ...valid, step: 1.5 }).success, false);
    assert.equal(saveTourProgressInput.safeParse({ ...valid, expectedProfileId: undefined }).success, false);
  });

  it("only allows anonymous storefront tours to use browser persistence", () => {
    assert.equal(guestTourStorageKey({ kind: "guest" }, "storefront", "bella-vita"), "fides:guest-storefront-tour:v2:bella-vita");
    assert.equal(guestTourStorageKey({ kind: "guest" }, "booking", "bella-vita"), null);
    assert.equal(guestTourStorageKey({ kind: "unavailable" }, "storefront", "bella-vita"), null);
    const customer = { kind: "customer", profileId: "account", saved: { booking: null, storefront: null } } as const;
    assert.equal(guestTourStorageKey(customer, "booking", "bella-vita"), null);
    assert.equal(guestTourStorageKey(customer, "storefront", "bella-vita"), null);
  });
});
