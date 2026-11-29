import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  filterTenants,
  formatMoney,
  isRenewingSoon,
  paginate,
  tenantsCsv,
  type TenantItem,
} from "../../features/tenants/model.ts";

const now = "2026-11-01T02:00:00Z";

const tenant = (over: Partial<TenantItem>): TenantItem => ({
  id: "a",
  tenantId: "t",
  name: "Bella Vita",
  reference: "FID-1",
  initials: "BV",
  owner: "Maria Santos",
  email: "maria@example.test",
  access: "active",
  planCode: "business",
  planName: "Business",
  price: 1499,
  billingStatus: "active",
  nextBilling: "2026-11-05T02:00:00Z",
  scheduledPlan: null,
  approvedAt: null,
  ...over,
});

describe("renewals", () => {
  it("counts active businesses whose period or trial ends within seven days", () => {
    assert.equal(isRenewingSoon(tenant({}), now), true);
    assert.equal(isRenewingSoon(tenant({ nextBilling: "2026-11-08T02:00:00Z" }), now), true);
    assert.equal(isRenewingSoon(tenant({ nextBilling: "2026-11-09T02:00:00Z" }), now), false);
    assert.equal(isRenewingSoon(tenant({ nextBilling: "2026-10-30T02:00:00Z" }), now), false);
  });

  it("ignores suspended, cancelled and unknown billing", () => {
    assert.equal(isRenewingSoon(tenant({ access: "suspended" }), now), false);
    assert.equal(isRenewingSoon(tenant({ billingStatus: "cancelled" }), now), false);
    assert.equal(isRenewingSoon(tenant({ nextBilling: null }), now), false);
  });
});

describe("tenant list", () => {
  const list = [tenant({}), tenant({ id: "b", name: "Calm Spa", access: "suspended", planCode: "basic", owner: "Jo Lim" })];

  it("filters by search, status and plan together", () => {
    const ids = (filter: { query?: string; status?: "all" | "suspended" | "renewing"; plan?: string }) =>
      filterTenants(list, { query: "", status: "all", plan: "all", ...filter }, now).map((item) => item.id);
    assert.deepEqual(ids({ query: "calm" }), ["b"]);
    assert.deepEqual(ids({ status: "suspended" }), ["b"]);
    assert.deepEqual(ids({ status: "renewing" }), ["a"]);
    assert.deepEqual(ids({ plan: "basic" }), ["b"]);
    assert.deepEqual(ids({ query: "calm", plan: "business" }), []);
  });

  it("keeps the page number in range", () => {
    const rows = Array.from({ length: 45 }, (_, index) => index);
    assert.deepEqual(paginate(rows, 3, 20), { rows: [40, 41, 42, 43, 44], page: 3, pages: 3 });
    assert.equal(paginate(rows, 9, 20).page, 3);
    assert.equal(paginate(rows, 0, 20).page, 1);
    assert.deepEqual(paginate([], 1), { rows: [], page: 1, pages: 1 });
  });

  it("exports pesos and stops spreadsheet formulas from applicant names", () => {
    const csv = tenantsCsv([tenant({ name: '=HYPERLINK("http://x")', owner: "+1" })]);
    assert.ok(csv.includes(`"'=HYPERLINK(""http://x"")"`));
    assert.ok(csv.includes(`"'+1"`));
    assert.ok(csv.startsWith('"Business"'));
    assert.equal(formatMoney(1499), "₱1,499");
  });
});
