import { z } from "zod";
import { INQUIRY_NOTE_MAX_LENGTH } from "./inbox-model.ts";

export const workspaceInquiryScopeInput = z.strictObject({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]{1,80}$/, "Invalid workspace address."),
});

export const listInquiriesInput = z.strictObject({
  tenantId: z.guid(),
});

export const markInquiryReadInput = z.strictObject({
  tenantId: z.guid(),
  inquiryId: z.guid(),
});

export const updateInquiryStatusInput = z.strictObject({
  tenantId: z.guid(),
  inquiryId: z.guid(),
  status: z.enum(["Read", "Resolved"]),
});

export const saveInquiryNoteInput = z.strictObject({
  tenantId: z.guid(),
  inquiryId: z.guid(),
  note: z.string().max(INQUIRY_NOTE_MAX_LENGTH, `Notes can be up to ${INQUIRY_NOTE_MAX_LENGTH.toLocaleString()} characters.`),
});
