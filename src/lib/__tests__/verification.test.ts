import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  daysWaiting,
  isOverdue,
  matchesQuery,
  missingRequired,
  sortItems,
  startOfManilaDay,
  tabOf,
} from "../../features/verification/model.ts";
import { buildDocumentList } from "../applications/documents.ts";

describe("review waiting time", () => {
  it("counts calendar days in manila, not 24-hour blocks", () => {
    // 11:30pm on the 1st to 12:30am on the 2nd, manila time
    assert.equal(daysWaiting("2026-10-01T15:30:00Z", "2026-10-01T16:30:00Z"), 1);
    assert.equal(daysWaiting("2026-10-01T16:30:00Z", "2026-10-02T15:30:00Z"), 0);
  });

  it("is overdue only after the three day target, and only while pending", () => {
    const submittedAt = "2026-10-01T02:00:00Z";
    assert.equal(isOverdue({ status: "pending", waitingSince: submittedAt }, "2026-10-04T02:00:00Z"), false);
    assert.equal(isOverdue({ status: "pending", waitingSince: submittedAt }, "2026-10-05T02:00:00Z"), true);
    assert.equal(isOverdue({ status: "approved", waitingSince: submittedAt }, "2026-10-05T02:00:00Z"), false);
  });

  it("starts today at manila midnight", () => {
    assert.equal(startOfManilaDay("2026-10-01T16:30:00Z"), "2026-10-01T16:00:00.000Z");
  });
});

describe("review queue", () => {
  const item = { business: "Bella Vita", reference: "FID-1", owner: "Maria Santos", email: "maria@example.test" };

  it("searches business, reference, owner and email", () => {
    for (const query of ["bella", "fid-1", "santos", "MARIA@"]) assert.equal(matchesQuery(item, query), true);
    assert.equal(matchesQuery(item, "dental"), false);
  });

  it("orders decided items by decision time and pending ones by submission", () => {
    const items = [
      { reference: "a", waitingSince: "2026-10-01T00:00:00Z", decidedAt: "2026-10-09T00:00:00Z" },
      { reference: "b", waitingSince: "2026-10-05T00:00:00Z", decidedAt: null },
    ];
    assert.deepEqual(sortItems(items, "newest").map((entry) => entry.reference), ["a", "b"]);
    assert.deepEqual(sortItems(items, "oldest").map((entry) => entry.reference), ["b", "a"]);
  });

  it("keeps suspended accounts with the approved ones", () => {
    assert.equal(tabOf("suspended"), "approved");
    assert.equal(tabOf("rejected"), "rejected");
  });
});

describe("documents to review", () => {
  it("lists what is missing, including the licence an industry needs", () => {
    const missing = missingRequired(buildDocumentList([], "Dental Clinic")).map((document) => document.key);
    for (const key of ["government_id", "dti_sec_registration", "mayors_permit", "bir_registration", "doh_clinic_license", "professional_licenses"]) {
      assert.ok(missing.includes(key), `expected ${key} to be required`);
    }
    // older applications were never asked for the back of the id, newer ones are
    assert.ok(!missing.includes("government_id_back"));
    assert.ok(missingRequired(buildDocumentList([], "Dental Clinic", true)).some((document) => document.key === "government_id_back"));
  });

  it("does not ask for industry licences from other businesses", () => {
    const keys = buildDocumentList([], "Hair Salon").map((document) => document.key);
    assert.ok(!keys.includes("doh_clinic_license"));
  });
});
