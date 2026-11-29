import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  formatMoney,
  isRenewingSoon,
  renewalWindow,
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
  it("asks the database for the same renewal window the screen uses", () => {
    const { from, before } = renewalWindow(now);
    for (const nextBilling of ["2026-10-31T15:59:00Z", from, "2026-11-08T02:00:00Z", "2026-11-08T15:59:00Z", before]) {
      assert.equal(isRenewingSoon(tenant({ nextBilling }), now), nextBilling >= from && Date.parse(nextBilling) < Date.parse(before), nextBilling);
    }
  });

  it("exports pesos and stops spreadsheet formulas from applicant names", () => {
    const csv = tenantsCsv([tenant({ name: '=HYPERLINK("http://x")', owner: "+1" })]);
    assert.ok(csv.includes(`"'=HYPERLINK(""http://x"")"`));
    assert.ok(csv.includes(`"'+1"`));
    assert.ok(csv.startsWith('"Business"'));
    assert.equal(formatMoney(1499), "₱1,499");
  });
});
