import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  BIR_DISCLAIMER,
  buildReportSummary,
  escapeLikeLiteral,
  quarterRange,
  quarterState,
  taxClassFromDb,
  taxClassToDb,
  trendMonths,
} from "../../features/reports/model.ts";
import {
  ledgerExportInput,
  ledgerPageInput,
  reportSummaryInput,
  taxClassificationInput,
} from "../../features/reports/schema.ts";

const TENANT_ID = "11111111-1111-4111-8111-111111111111";

describe("bir quarters & tax classification helpers", () => {
  it("covers each quarter of the chosen year", () => {
    assert.deepEqual(quarterRange(2027, 1), { start: "2027-01-01", end: "2027-03-31" });
    assert.deepEqual(quarterRange(2026, 4), { start: "2026-10-01", end: "2026-12-31" });
  });

  it("knows which quarters are over, running or still to come", () => {
    assert.equal(quarterState(2026, 3, "2026-11-30"), "closed");
    assert.equal(quarterState(2026, 4, "2026-12-31"), "current");
    assert.equal(quarterState(2026, 4, "2027-01-01"), "closed");
    assert.equal(quarterState(2027, 2, "2027-01-01"), "upcoming");
  });

  it("maps tax classification cleanly between db and ui values", () => {
    assert.equal(taxClassFromDb("vat"), "vat");
    assert.equal(taxClassFromDb("non_vat"), "nonVat");
    assert.equal(taxClassFromDb(null), "nonVat");
    assert.equal(taxClassToDb("vat"), "vat");
    assert.equal(taxClassToDb("nonVat"), "non_vat");
  });

  it("escapes literal underscores for ILIKE queries and keeps legal BIR disclaimer text", () => {
    assert.equal(escapeLikeLiteral("PAY_001_TEST"), "PAY\\_001\\_TEST");
    assert.match(BIR_DISCLAIMER, /does not transmit electronic returns directly to the Bureau of Internal Revenue/);
  });

  it("computes six-month trend anchors across year boundaries", () => {
    assert.deepEqual(trendMonths("2026-03-15"), [
      "2025-10-01",
      "2025-11-01",
      "2025-12-01",
      "2026-01-01",
      "2026-02-01",
      "2026-03-01",
    ]);
  });
});

describe("report input schemas", () => {
  it("accepts valid summary, ledger page, export and tax inputs", () => {
    assert.equal(
      reportSummaryInput.safeParse({
        tenantId: TENANT_ID,
        mode: "business",
        start: "2026-01-01",
        end: "2026-03-31",
        source: "walkIn",
        branchId: null,
      }).success,
      true
    );
    assert.equal(
      ledgerPageInput.safeParse({
        tenantId: TENANT_ID,
        branchId: "33333333-3333-4333-8333-333333333333",
        book: "sales",
        year: 2026,
        quarter: 1,
        method: "ewallet",
        category: "all",
        search: "PAY_123",
        sort: "newest",
        page: 1,
      }).success,
      true
    );
    assert.equal(
      ledgerExportInput.safeParse({
        tenantId: TENANT_ID,
        branchId: null,
        book: "cash",
        year: 2026,
        quarter: 4,
        method: "all",
        category: "all",
        search: "",
        sort: "oldest",
      }).success,
      true
    );
    // a branch is an id or null for every branch, never a name
    assert.equal(
      reportSummaryInput.safeParse({
        tenantId: TENANT_ID,
        mode: "business",
        start: "2026-01-01",
        end: "2026-03-31",
        source: "all",
        branchId: "Main",
      }).success,
      false
    );
    assert.equal(
      taxClassificationInput.safeParse({ tenantId: TENANT_ID, taxClass: "vat" }).success,
      true
    );
  });

  it("rejects inverted dates, ranges over two years, invalid quarters and unknown fields", () => {
    assert.equal(
      reportSummaryInput.safeParse({
        tenantId: TENANT_ID,
        mode: "operational",
        start: "2026-04-01",
        end: "2026-03-01",
        source: "all",
      }).success,
      false
    );
    assert.equal(
      reportSummaryInput.safeParse({
        tenantId: TENANT_ID,
        mode: "operational",
        start: "2024-01-01",
        end: "2026-05-01",
        source: "all",
      }).success,
      false
    );
    assert.equal(
      ledgerPageInput.safeParse({
        tenantId: TENANT_ID,
        book: "sales",
        year: 2026,
        quarter: 5,
        method: "all",
        category: "all",
        search: "",
        sort: "newest",
        page: 1,
      }).success,
      false
    );
    assert.equal(
      taxClassificationInput.safeParse({
        tenantId: TENANT_ID,
        taxClass: "vat",
        extra: "not-allowed",
      }).success,
      false
    );
  });
});

describe("buildReportSummary", () => {
  const baseArgs = {
    range: { start: "2026-03-01", end: "2026-03-31" },
    source: "all" as const,
    months: trendMonths("2026-03-31"),
    document: {
      daily: [
        { day: "2026-03-05", source: "online", count: 2, gross: 200000 },
        { day: "2026-03-05", source: "walk_in", count: 1, gross: 50000 },
        { day: "2026-03-02", source: "phone", count: 1, gross: 80000 },
      ],
      outcomes: [
        { staff_id: "s1", status: "completed", count: 3 },
        { staff_id: "s1", status: "cancelled", count: 1 },
        { staff_id: "s2", status: "completed", count: 1 },
        { staff_id: "s2", status: "no_show", count: 2 },
      ],
      staff: [
        { staff_id: "s1", services: 3, revenue: 250000, commission: 25000 },
        { staff_id: "s2", services: 1, revenue: 80000, commission: 15000 },
      ],
      months: [
        { month: "2026-02", gross: 120000 },
        { month: "2026-03", gross: 330000 },
      ],
    },
    members: [
      { id: "s1", fullName: "Ana", commissionRule: "10% of service price", active: true },
      { id: "s2", fullName: "Ben", commissionRule: "₱150.00 per service", active: false },
      { id: "s3", fullName: "Inactive Idle", commissionRule: "10% of service price", active: false },
    ],
  };

  it("aggregates outcomes, booking sources, chronological days, active/historical staff and commissions", () => {
    const summary = buildReportSummary({ ...baseArgs, commissionsIncluded: true });
    assert.deepEqual(summary.counts, { completed: 4, cancelled: 1, noShow: 2 });
    assert.equal(summary.gross, 330000);
    assert.equal(summary.commissions, 40000);
    assert.equal(summary.commissionsIncluded, true);
    assert.deepEqual(summary.bySource, [
      { source: "online", count: 2, gross: 200000 },
      { source: "walkIn", count: 1, gross: 50000 },
      { source: "phone", count: 1, gross: 80000 },
    ]);
    assert.deepEqual(
      summary.daily.map((d) => ({ day: d.day, total: d.total })),
      [
        { day: "2026-03-02", total: 1 },
        { day: "2026-03-05", total: 3 },
      ]
    );
    assert.deepEqual(
      summary.staff.map((m) => ({ name: m.name, commission: m.commission, rule: m.rule })),
      [
        { name: "Ana", commission: 25000, rule: "10% of service price" },
        { name: "Ben", commission: 15000, rule: "₱150.00 per service" },
      ]
    );
    assert.equal(summary.trend.at(-1)?.gross, 330000);
    assert.equal(summary.trend.at(-2)?.gross, 120000);
  });

  it("omits commission figures and rules when the tenant plan excludes commissions", () => {
    const summary = buildReportSummary({ ...baseArgs, commissionsIncluded: false });
    assert.equal(summary.commissions, 0);
    assert.equal(summary.commissionsIncluded, false);
    assert.deepEqual(
      summary.staff.map((m) => ({ name: m.name, commission: m.commission, rule: m.rule })),
      [
        { name: "Ana", commission: 0, rule: "" },
        { name: "Ben", commission: 0, rule: "" },
      ]
    );
  });
});
