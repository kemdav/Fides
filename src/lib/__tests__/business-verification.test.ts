import assert from "node:assert/strict";
import { test } from "node:test";
import { BUSINESS_DOCUMENTS } from "../registration/document-requirements.ts";
import { VERIFICATION_GROUPS, buildGroups, groupOfDocument, lockMessage, type SubmittedDocument } from "../../features/business-verification/model.ts";

const row = (documentType: string, status: SubmittedDocument["status"], rejectionReason: string | null = null): SubmittedDocument => ({
  id: documentType,
  documentType,
  status,
  rejectionReason,
  fileName: `${documentType}.pdf`,
  updatedAt: "2026-12-04T00:00:00Z",
});

test("every grouped document exists in the registration document list", () => {
  const known = new Set<string>(BUSINESS_DOCUMENTS.map(({ key }) => key));
  for (const { documents } of VERIFICATION_GROUPS) for (const key of documents) assert.ok(known.has(key), key);
});

test("each document belongs to exactly one group", () => {
  const all = VERIFICATION_GROUPS.flatMap(({ documents }) => documents as readonly string[]);
  assert.equal(new Set(all).size, all.length);
  assert.equal(groupOfDocument("health_cards"), "staff_health");
  assert.equal(groupOfDocument("mayors_permit"), null);
});

test("a group stays locked and names its missing documents until all are approved", () => {
  const [invoicing] = buildGroups([row("authority_to_print", "approved"), row("service_invoices", "pending")], new Set());
  assert.equal(invoicing?.unlocked, false);
  assert.deepEqual(invoicing?.missing, ["Service Invoices", "Registered Books of Accounts"]);
  assert.match(lockMessage({ capability: invoicing?.capability ?? "", missing: invoicing?.missing ?? [] }), /Invoicing and BIR tax exports stays locked/);
});

test("a group unlocks when every document is approved, and reports enabled only then", () => {
  const approved = VERIFICATION_GROUPS[2].documents.map((key) => row(key, "approved"));
  const [, , health] = buildGroups(approved, new Set(["staff_health"]));
  assert.equal(health?.unlocked, true);
  assert.equal(health?.enabled, true);
  const [, , relocked] = buildGroups(approved.slice(0, 1), new Set(["staff_health"]));
  assert.equal(relocked?.enabled, false);
});

test("rejected documents show their reason and count as missing", () => {
  const [, storefront] = buildGroups([row("fire_safety", "rejected", "Certificate has expired")], new Set());
  const doc = storefront?.documents.find(({ key }) => key === "fire_safety");
  assert.equal(doc?.status, "rejected");
  assert.equal(doc?.rejectionReason, "Certificate has expired");
  assert.ok(storefront?.missing.includes("Fire Safety Inspection Certificate"));
  assert.equal(storefront?.documents.find(({ key }) => key === "community_tax")?.status, "not_submitted");
});
