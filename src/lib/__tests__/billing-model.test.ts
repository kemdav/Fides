import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { balanceCents, formatCents, invoicesCsv, type InvoiceItem } from "../../features/billing/admin/model.ts";

const invoice: InvoiceItem = {
  id: "1",
  number: "INV-2026-00001",
  business: "Bella, Vita",
  email: "owner@example.com",
  applicationId: null,
  plan: "Business",
  kind: "renewal",
  totalCents: 149900,
  paidCents: 50000,
  status: "unpaid",
  issuedAt: "2026-12-01T00:00:00Z",
  dueAt: "2026-12-08T00:00:00Z",
  paidAt: null,
  pendingProofs: 0,
};

describe("billing amounts", () => {
  it("shows whole pesos without decimals and centavos with them", () => {
    assert.equal(formatCents(149900), "₱1,499");
    assert.equal(formatCents(149950), "₱1,499.50");
  });

  it("never reports a negative balance", () => {
    assert.equal(balanceCents(invoice), 99900);
    assert.equal(balanceCents({ totalCents: 100, paidCents: 500 }), 0);
  });

  it("exports invoices in pesos with commas quoted", () => {
    const [header, row] = invoicesCsv([invoice]).split("\n");
    assert.match(header ?? "", /^"Invoice","Business"/);
    assert.match(row ?? "", /"Bella, Vita"/);
    assert.match(row ?? "", /"1499","500","Unpaid"/);
  });
});
