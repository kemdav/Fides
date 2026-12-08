import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { chartCeiling, eventsCsv, formatEventTime, parseActivityCategory, rangeBounds, weekActivity, type ActivityEvent } from "../../features/activity/model.ts";
import { manilaMidnight } from "../manila.ts";
import { pageCount, readPaged } from "../paging.ts";
import { matchAny, searchTerm } from "../search.ts";

// 1 am on november 29 in manila, still the 28th in utc
const now = "2026-11-28T17:00:00.000Z";

describe("activity date ranges", () => {
  it("starts days at manila midnight", () => {
    assert.equal(manilaMidnight(now), "2026-11-28T16:00:00.000Z");
    assert.equal(manilaMidnight(now, 1), "2026-11-27T16:00:00.000Z");
  });

  it("bounds each filter", () => {
    assert.deepEqual(rangeBounds("all", now), { from: null, before: null });
    assert.deepEqual(rangeBounds("today", now), { from: "2026-11-28T16:00:00.000Z", before: null });
    assert.deepEqual(rangeBounds("yesterday", now), { from: "2026-11-27T16:00:00.000Z", before: "2026-11-28T16:00:00.000Z" });
    assert.equal(rangeBounds("week", now).from, "2026-11-22T16:00:00.000Z");
    assert.equal(rangeBounds("month", now).from, "2026-10-30T16:00:00.000Z");
  });

  it("names recent days", () => {
    assert.match(formatEventTime("2026-11-28T16:30:00Z", now), /^Today, 00:30$/);
    assert.match(formatEventTime("2026-11-28T15:30:00Z", now), /^Yesterday, 23:30$/);
    assert.match(formatEventTime("2026-11-20T02:00:00Z", now), /^Nov 20, 2026, 10:00$/);
  });
});

describe("activity categories", () => {
  it("accepts every category stored by the database", () => {
    const categories = ["verification", "account", "pricing", "billing", "security"] as const;
    assert.deepEqual(categories.map(parseActivityCategory), categories);
  });

  it("rejects unknown categories", () => {
    assert.throws(() => parseActivityCategory("unknown"), /Unknown admin activity category: unknown/);
  });
});

describe("list search", () => {
  it("cannot break out of the quoted filter value", () => {
    assert.equal(searchTerm('  salon"),actor.eq.(x  '), "salon ),actor.eq.(x");
    assert.equal(searchTerm("%*\\\""), "");
    assert.equal(searchTerm("Señor's Spa + Co. (Cebu)"), "Señor's Spa + Co. (Cebu)");
    assert.equal(matchAny(["a", "b"], "x y"), 'a.ilike."*x y*",b.ilike."*x y*"');
  });
});

describe("server paging", () => {
  const rows = Array.from({ length: 45 }, (_, index) => index);
  const read = (page: number, total = rows.length) =>
    readPaged(page, 20, async () => total, async (first, last) => rows.slice(0, total).slice(first, last + 1));

  it("reads only the rows of the page asked for", async () => {
    assert.deepEqual(await read(2), { rows: rows.slice(20, 40), total: 45, page: 2, pages: 3 });
    assert.deepEqual((await read(3)).rows, [40, 41, 42, 43, 44]);
  });

  it("keeps the page number in range", async () => {
    assert.equal((await read(9)).page, 3);
    assert.equal((await read(0)).page, 1);
    assert.deepEqual(await read(4, 0), { rows: [], total: 0, page: 1, pages: 1 });
    assert.equal(pageCount(40, 20), 2);
  });
});

describe("weekly verification counts", () => {
  const week = weekActivity(
    [
      { action: "Application submitted", created_at: "2026-11-28T16:10:00Z" },
      { action: "Application resubmitted", created_at: "2026-11-27T20:00:00Z" },
      { action: "Verification completed", created_at: "2026-11-27T20:00:00Z" },
      { action: "Account suspended", created_at: "2026-11-27T20:00:00Z" },
      { action: "Application submitted", created_at: "2026-11-01T00:00:00Z" },
    ],
    now
  );

  it("lists seven days ending today", () => {
    assert.equal(week.length, 7);
    assert.equal(week[0]?.day, "2026-11-23");
    assert.equal(week[6]?.day, "2026-11-29");
  });

  it("counts submissions and reviews on their manila day only", () => {
    assert.deepEqual(
      week.map((day) => [day.submitted, day.reviewed]),
      [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [1, 1], [1, 0]]
    );
  });

  it("scales the chart to four whole steps", () => {
    assert.deepEqual([0, 3, 4, 5, 23].map(chartCeiling), [4, 4, 4, 8, 24]);
  });
});

describe("activity export", () => {
  it("quotes cells and defuses formulas", () => {
    const event: ActivityEvent = {
      id: "1",
      business: '=HYPERLINK("x")',
      actor: "Admin",
      action: "Application rejected",
      category: "verification",
      at: now,
      before: "pending",
      after: "rejected",
      reason: 'said "no", twice',
    };
    const [header, row] = eventsCsv([event]).split("\n");
    assert.match(header ?? "", /^"Business","Action","By"/);
    assert.match(row ?? "", /^"'=HYPERLINK\(""x""\)",/);
    assert.match(row ?? "", /"said ""no"", twice"$/);
  });
});
