import { OTHER_DOCUMENT_KEY, OTHER_LABEL_MAX, OTHER_LABEL_MIN } from "../../lib/registration/options.ts";
import { z } from "zod";
import { businessFieldKeys } from "../application-updates/fields.ts";

// input for every admin operation. pure module: forms may import it too.

export const REASON_MIN = 10;
export const REASON_MAX = 500;
/** bulk actions work one tenant at a time, so keep a request bounded */
export const BULK_MAX = 100;

const id = z.uuid("Choose a valid record.");
const reason = z
  .string()
  .trim()
  .min(REASON_MIN, `Give a reason of at least ${REASON_MIN} characters.`)
  .max(REASON_MAX, `Keep the reason under ${REASON_MAX} characters.`);
const planCode = z.string().regex(/^[a-z0-9][a-z0-9_-]{0,59}$/, "Choose a valid plan.");
const ids = z.array(id).min(1, "Select at least one tenant.").max(BULK_MAX, `Select ${BULK_MAX} tenants or fewer.`);

export const applicationInput = z.strictObject({ applicationId: id });

export const rejectApplicationInput = z.strictObject({ applicationId: id, reason });

export const tenantAccessInput = z.strictObject({
  applicationIds: ids,
  access: z.enum(["active", "suspended"]),
  reason,
});

export const changePlanInput = z.strictObject({ applicationId: id, planCode, reason });

export const remindersInput = z.strictObject({ applicationIds: ids });

export const MAX_REQUESTED_DOCUMENTS = 20;

export const requestChangesInput = z.strictObject({
  applicationId: id,
  documents: z
    .array(z.string().regex(/^[a-z][a-z0-9_]{1,59}$/, "Choose a valid document."))
    .max(MAX_REQUESTED_DOCUMENTS, `Select ${MAX_REQUESTED_DOCUMENTS} documents or fewer.`),
  businessFields: z.array(z.enum(businessFieldKeys)).max(businessFieldKeys.length).default([]),
  /** a document that is not in the catalog, by name */
  otherDocument: z
    .string()
    .trim()
    .max(OTHER_LABEL_MAX, `Keep the document name under ${OTHER_LABEL_MAX} characters.`)
    .refine((name) => name === "" || name.length >= OTHER_LABEL_MIN, `Use at least ${OTHER_LABEL_MIN} characters for the document name.`)
    .refine((name) => !/[\u0000-\u001f]/.test(name), "Use plain text for the document name.")
    .default(""),
  note: z.string().trim().max(REASON_MAX, `Keep the message under ${REASON_MAX} characters.`),
}).refine((input) => input.documents.length + input.businessFields.length > 0 || input.otherDocument !== "", {
  path: ["documents"],
  message: "Choose at least one document or business detail.",
}).refine((input) => new Set([...input.documents, ...(input.otherDocument ? [OTHER_DOCUMENT_KEY] : [])]).size <= MAX_REQUESTED_DOCUMENTS, {
  path: ["documents"],
  message: `Select ${MAX_REQUESTED_DOCUMENTS} documents or fewer.`,
});

const pageNumber = z.number().int().min(1).max(100000);

export const reviewPageInput = z.strictObject({
  tab: z.enum(["pending", "changes_requested", "approved", "rejected"]),
  query: z.string().max(80),
  sort: z.enum(["oldest", "newest"]),
  page: pageNumber,
});

export const tenantListPageInput = z.strictObject({ applicationId: z.guid(), page: pageNumber });

const tenantFilters = {
  query: z.string().max(80),
  status: z.enum(["all", "active", "suspended", "renewing"]),
  plan: z.string().max(40),
  sort: z.enum(["newest", "oldest", "name", "billing"]).default("newest"),
};

export const tenantPageInput = z.strictObject({ ...tenantFilters, page: pageNumber });

export const tenantExportInput = z.strictObject(tenantFilters);

const activityFilters = {
  query: z.string().max(80),
  category: z.enum(["all", "approvals", "rejections", "suspensions", "plans", "tiers", "billing", "security"]),
  range: z.enum(["all", "today", "yesterday", "week", "month"]),
};

export const activityPageInput = z.strictObject({ ...activityFilters, page: pageNumber });

export const activityExportInput = z.strictObject(activityFilters);

export const documentLinkInput = z.strictObject({ documentId: id, download: z.boolean() });

const proofFilters = {
  query: z.string().max(80),
  status: z.enum(["pending_verification", "verified", "rejected", "all"]),
};
const invoiceFilters = {
  query: z.string().max(80),
  status: z.enum(["all", "unpaid", "overdue", "paid", "void"]),
};

export const proofPageInput = z.strictObject({ ...proofFilters, page: pageNumber });
export const invoicePageInput = z.strictObject({ ...invoiceFilters, page: pageNumber });
export const invoiceExportInput = z.strictObject(invoiceFilters);

const supportStatus = z.enum(["new", "answered", "archived"]);
export const supportPageInput = z.strictObject({ query: z.string().trim().max(80).default(""), status: z.enum(["new", "answered", "archived", "all"]).default("new"), page: pageNumber });
export const supportStatusInput = z.strictObject({ id, status: supportStatus });

export const verifyPaymentInput = z.strictObject({
  submissionId: id,
  /** centavos actually received */
  amountCents: z.number().int().min(1, "Enter the amount received.").max(100_000_000, "That amount is too large."),
});
export const rejectPaymentInput = z.strictObject({ submissionId: id, reason });
export const receiptLinkInput = z.strictObject({ submissionId: id, download: z.boolean() });
export const voidInvoiceInput = z.strictObject({ invoiceId: id, reason });
export const extendInvoiceInput = z.strictObject({
  invoiceId: id,
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date."),
  reason,
});
