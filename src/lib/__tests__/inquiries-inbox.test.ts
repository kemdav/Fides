import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  countInquiriesByStatus,
  INQUIRY_NOTE_MAX_LENGTH,
  rowToInquiry,
  statusFromDb,
  statusToDb,
} from "../../features/inquiries/inbox-model.ts";
import {
  listInquiriesInput,
  markInquiryReadInput,
  saveInquiryNoteInput,
  updateInquiryStatusInput,
  workspaceInquiryScopeInput,
} from "../../features/inquiries/inbox-schema.ts";

const TENANT_ID = "11111111-1111-4111-8111-111111111111";
const INQUIRY_ID = "22222222-2222-4222-8222-222222222222";

describe("inquiries inbox model helpers", () => {
  it("maps status values cleanly between db and ui", () => {
    assert.equal(statusFromDb("unread"), "Unread");
    assert.equal(statusFromDb("read"), "Read");
    assert.equal(statusFromDb("resolved"), "Resolved");
    assert.equal(statusFromDb(null), "Unread");
    assert.equal(statusFromDb("unexpected"), "Unread");

    assert.equal(statusToDb("Unread"), "unread");
    assert.equal(statusToDb("Read"), "read");
    assert.equal(statusToDb("Resolved"), "resolved");
  });

  it("maps database rows to inbox items and omits empty optional contacts", () => {
    const withPhone = rowToInquiry({
      id: INQUIRY_ID,
      name: "Isabel Navarro",
      email: " isabel@example.com ",
      phone: " +63 917 123 4567 ",
      topic: "Bridal hair",
      message: "Do you do on-location?",
      created_at: "2026-12-01T02:00:00Z",
      status: "unread",
      internal_note: "",
    });
    assert.deepEqual(withPhone, {
      id: INQUIRY_ID,
      sender: "Isabel Navarro",
      email: "isabel@example.com",
      phone: "+63 917 123 4567",
      subject: "Bridal hair",
      message: "Do you do on-location?",
      receivedAt: "2026-12-01T02:00:00Z",
      status: "Unread",
      note: "",
    });

    const withoutPhone = rowToInquiry({
      id: INQUIRY_ID,
      name: "Nina Bautista",
      email: "nina@example.com",
      phone: "   ",
      topic: "Gift voucher",
      message: "Hello",
      created_at: "2026-12-01T03:00:00Z",
      status: "resolved",
      internal_note: "Replied via email.",
    });
    assert.equal("phone" in withoutPhone, false);
    assert.equal(withoutPhone.status, "Resolved");
    assert.equal(withoutPhone.note, "Replied via email.");
  });

  it("counts inquiries accurately by status", () => {
    assert.deepEqual(
      countInquiriesByStatus([
        { status: "Unread" },
        { status: "Unread" },
        { status: "Read" },
        { status: "Resolved" },
      ]),
      { All: 4, Unread: 2, Read: 1, Resolved: 1 }
    );
  });
});

describe("inquiries inbox input schemas", () => {
  it("accepts valid workspace, list, read, status and note payloads", () => {
    assert.equal(workspaceInquiryScopeInput.safeParse({ slug: "Bella-Vita" }).success, true);
    assert.equal(listInquiriesInput.safeParse({ tenantId: TENANT_ID }).success, true);
    assert.equal(markInquiryReadInput.safeParse({ tenantId: TENANT_ID, inquiryId: INQUIRY_ID }).success, true);
    assert.equal(
      updateInquiryStatusInput.safeParse({ tenantId: TENANT_ID, inquiryId: INQUIRY_ID, status: "Resolved" }).success,
      true
    );
    assert.equal(
      saveInquiryNoteInput.safeParse({ tenantId: TENANT_ID, inquiryId: INQUIRY_ID, note: "Called customer back." }).success,
      true
    );
  });

  it("rejects invalid ids, bad slugs, unsupported status transitions, oversized notes and extra keys", () => {
    assert.equal(workspaceInquiryScopeInput.safeParse({ slug: "bad slug!" }).success, false);
    assert.equal(listInquiriesInput.safeParse({ tenantId: "not-a-uuid" }).success, false);
    assert.equal(
      updateInquiryStatusInput.safeParse({ tenantId: TENANT_ID, inquiryId: INQUIRY_ID, status: "Unread" }).success,
      false
    );
    assert.equal(
      saveInquiryNoteInput.safeParse({
        tenantId: TENANT_ID,
        inquiryId: INQUIRY_ID,
        note: "x".repeat(INQUIRY_NOTE_MAX_LENGTH + 1),
      }).success,
      false
    );
    assert.equal(
      markInquiryReadInput.safeParse({ tenantId: TENANT_ID, inquiryId: INQUIRY_ID, extra: true }).success,
      false
    );
  });
});
