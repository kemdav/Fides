import { z } from "zod";

const day = z.iso.date();

export const reportSummaryInput = z
  .strictObject({
    tenantId: z.guid(),
    mode: z.enum(["operational", "business"]),
    start: day,
    end: day,
    source: z.enum(["all", "online", "walkIn", "phone"]),
    branchId: z.guid().nullable(),
  })
  // two years at most, so one request cannot ask for everything ever recorded
  .refine(({ start, end }) => start <= end && Date.parse(end) - Date.parse(start) <= 731 * 86_400_000, "Choose a shorter date range.");

const ledger = {
  tenantId: z.guid(),
  branchId: z.guid().nullable(),
  book: z.enum(["sales", "cash"]),
  year: z.number().int().min(2000).max(2200),
  quarter: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  method: z.enum(["all", "cash", "ewallet", "card", "bank_transfer", "other", "split", "unpaid"]),
  category: z.string().max(80),
  search: z.string().max(80),
  sort: z.enum(["newest", "oldest"]),
};

export const ledgerPageInput = z.strictObject({ ...ledger, page: z.number().int().min(1).max(100000) });

export const ledgerExportInput = z.strictObject(ledger);

export const taxClassificationInput = z.strictObject({
  tenantId: z.guid(),
  taxClass: z.enum(["nonVat", "vat"]),
});
