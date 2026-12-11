import assert from "node:assert/strict";
import { test } from "node:test";
import { canDeleteNote, canEditNote } from "../../features/customer-notes/model.ts";
import { deleteNoteInput, editNoteInput } from "../../features/customer-notes/schema.ts";
import { buildExportFile, customerExportSchema, erasureSummarySchema, exportCsvRows, exportFileName, ledgerEntrySchema, ledgerPath, type CustomerExport } from "../../features/customer-privacy/model.ts";
import { eraseInput, exportInput } from "../../features/customer-privacy/schema.ts";

const id = "11111111-1111-4111-8111-111111111111";

const sample: CustomerExport = customerExportSchema.parse({
  generated_at: "2026-12-10T01:02:03Z",
  customer: { id, full_name: "Maria Santos", email: "maria@example.test", phone: null, birthday: "1990-01-02", address: null, marketing_opt_in: true, has_account: false, created_at: "2026-01-01T00:00:00Z", archived_at: null },
  notes: [{ id: "n1", body: '=SUM(1,1) and "quoted"', created_at: "2026-02-01T00:00:00Z", edited_at: null }],
  appointments: [
    {
      id: "a1", starts_at: "2026-03-01T01:00:00Z", ends_at: "2026-03-01T02:00:00Z", status: "completed", source: "walk_in", notes: null, cancellation_reason: null,
      total_cents: 50000, paid_cents: 50000, payment_status: "paid", created_at: "2026-03-01T00:00:00Z",
      services: [{ name: "Haircut", type: "service", price_cents: 50000, duration_minutes: 60 }],
    },
  ],
  payments: [],
  reviews: [],
  waitlist: [],
  invitations: [],
});

test("only the author edits a note, the author or a manager deletes it", () => {
  assert.equal(canEditNote({ authorId: "a" }, "a"), true);
  assert.equal(canEditNote({ authorId: "a" }, "b"), false);
  assert.equal(canDeleteNote({ authorId: "a" }, "a", "receptionist"), true);
  assert.equal(canDeleteNote({ authorId: "a" }, "b", "receptionist"), false);
  assert.equal(canDeleteNote({ authorId: "a" }, "b", "owner"), true);
  assert.equal(canDeleteNote({ authorId: "a" }, "b", "admin"), true);
});

test("note input is trimmed, bounded and needs real ids", () => {
  assert.equal(editNoteInput.safeParse({ noteId: id, body: "   " }).success, false);
  assert.equal(editNoteInput.safeParse({ noteId: id, body: "x".repeat(1001) }).success, false);
  assert.equal(editNoteInput.parse({ noteId: id, body: "  hello  " }).body, "hello");
  assert.equal(deleteNoteInput.safeParse({ noteId: "not-an-id" }).success, false);
});

test("erasing needs the typed confirmation, exporting needs a known format", () => {
  assert.equal(eraseInput.safeParse({ customerId: id, confirmation: "erase" }).success, false);
  assert.equal(eraseInput.safeParse({ customerId: id }).success, false);
  assert.equal(eraseInput.safeParse({ customerId: id, confirmation: "ERASE" }).success, true);
  assert.equal(exportInput.safeParse({ customerId: id, format: "xml" }).success, false);
  assert.equal(exportInput.safeParse({ customerId: id, format: "csv" }).success, true);
});

test("the export file name carries no personal data", () => {
  assert.equal(exportFileName(sample, "json"), "fides-customer-data-11111111-2026-12-10.json");
  assert.ok(!exportFileName(sample, "csv").toLowerCase().includes("maria"));
});

test("the json export is the full record", () => {
  const file = buildExportFile(sample, "json");
  assert.equal(file.mimeType, "application/json;charset=utf-8");
  assert.deepEqual(JSON.parse(file.content), sample);
});

test("the csv export has one row per field and covers nested services", () => {
  const rows = exportCsvRows(sample);
  assert.deepEqual(rows[0], ["customer", id, "id", id]);
  assert.ok(rows.some((row) => row[0] === "customer" && row[2] === "phone" && row[3] === ""));
  assert.ok(rows.some((row) => row[0] === "appointments" && row[1] === "a1" && row[2] === "services[1].name" && row[3] === "Haircut"));
  const csv = buildExportFile(sample, "csv");
  assert.ok(csv.content.startsWith('"section","record","field","value"'));
  // formulas typed by staff cannot run when the file is opened in a spreadsheet
  assert.ok(csv.content.includes("\"'=SUM(1,1) and \"\"quoted\"\"\""));
});

test("an export that does not match the expected shape is rejected", () => {
  assert.equal(customerExportSchema.safeParse({ customer: {} }).success, false);
});

test("each erasure has one ledger file under its business and customer", () => {
  assert.equal(ledgerPath(id, "22222222-2222-4222-8222-222222222222"), `${id}/22222222-2222-4222-8222-222222222222.json`);
  assert.equal(ledgerEntrySchema.safeParse({ tenantId: id, customerId: id, erasedAt: "2026-12-10T00:00:00Z" }).success, true);
  assert.equal(ledgerEntrySchema.safeParse({ tenantId: "x", customerId: id, erasedAt: "now" }).success, false);
});

test("the erasure summary has the counts and nothing else needed", () => {
  const base = { notes_deleted: 0, invitations_deleted: 0, appointments_scrubbed: 0, payments_scrubbed: 0, reviews_scrubbed: 0, waitlist_scrubbed: 0, emails_scrubbed: 0, notifications_deleted: 0 };
  assert.equal(erasureSummarySchema.safeParse(base).success, true);
  assert.equal(erasureSummarySchema.safeParse({ ...base, notes_deleted: "3" }).success, false);
});
