import { z } from "zod";
import { toCsv } from "../../lib/csv.ts";

const text = z.string().nullable();

export const customerExportSchema = z.object({
  generated_at: z.string(),
  customer: z.object({
    id: z.string(),
    full_name: z.string(),
    email: text,
    phone: text,
    birthday: text,
    address: text,
    marketing_opt_in: z.boolean(),
    has_account: z.boolean(),
    created_at: z.string(),
    archived_at: text,
  }),
  notes: z.array(z.object({ id: z.string(), body: z.string(), created_at: z.string(), edited_at: text })),
  appointments: z.array(
    z.object({
      id: z.string(),
      starts_at: z.string(),
      ends_at: z.string(),
      status: z.string(),
      source: z.string(),
      notes: text,
      cancellation_reason: text,
      total_cents: z.number(),
      paid_cents: z.number(),
      payment_status: z.string(),
      created_at: z.string(),
      services: z.array(z.object({ name: text, type: z.string(), price_cents: z.number(), duration_minutes: z.number() })),
    })
  ),
  payments: z.array(
    z.object({
      id: z.string(),
      appointment_id: text,
      amount_cents: z.number(),
      net_cents: z.number().nullable(),
      vat_cents: z.number().nullable(),
      method: z.string(),
      status: z.string(),
      reference_number: text,
      notes: text,
      paid_at: text,
      refunded_at: text,
      voided_at: text,
      created_at: z.string(),
    })
  ),
  reviews: z.array(z.object({ id: z.string(), rating: z.number(), comment: text, status: z.string(), created_at: z.string() })),
  waitlist: z.array(z.object({ id: z.string(), joined_at: z.string(), status: z.string(), guest_name: text, guest_phone: text, notes: text })),
  invitations: z.array(
    z.object({ id: z.string(), email: z.string(), status: z.string(), sent_at: z.string(), expires_at: z.string(), accepted_at: text, canceled_at: text })
  ),
});

export type CustomerExport = z.infer<typeof customerExportSchema>;
export type ExportFormat = "json" | "csv";
export type ExportFile = { fileName: string; mimeType: string; content: string };

export const EXPORT_SECTIONS = ["notes", "appointments", "payments", "reviews", "waitlist", "invitations"] as const;

function flatten(value: unknown, path: string, out: [string, string][]): void {
  if (value === null || value === undefined) {
    out.push([path, ""]);
  } else if (Array.isArray(value)) {
    value.forEach((item, index) => flatten(item, `${path}[${index + 1}]`, out));
  } else if (typeof value === "object") {
    for (const [key, inner] of Object.entries(value)) flatten(inner, path ? `${path}.${key}` : key, out);
  } else {
    out.push([path, String(value)]);
  }
}

/** one row per field, so every section fits a single spreadsheet */
export function exportCsvRows(data: CustomerExport): string[][] {
  const rows: string[][] = [];
  const add = (section: string, record: string, value: unknown) => {
    const fields: [string, string][] = [];
    flatten(value, "", fields);
    for (const [field, cell] of fields) rows.push([section, record, field, cell]);
  };
  add("customer", data.customer.id, data.customer);
  for (const section of EXPORT_SECTIONS) {
    for (const item of data[section]) add(section, item.id, item);
  }
  return rows;
}

/** the name carries no personal data, only a short id and the date */
export function exportFileName(data: CustomerExport, format: ExportFormat): string {
  return `fides-customer-data-${data.customer.id.slice(0, 8)}-${data.generated_at.slice(0, 10)}.${format}`;
}

export function buildExportFile(data: CustomerExport, format: ExportFormat): ExportFile {
  const fileName = exportFileName(data, format);
  if (format === "json") return { fileName, mimeType: "application/json;charset=utf-8", content: JSON.stringify(data, null, 2) };
  return { fileName, mimeType: "text/csv;charset=utf-8", content: toCsv(["section", "record", "field", "value"], exportCsvRows(data)) };
}

export const erasureSummarySchema = z.object({
  notes_deleted: z.number(),
  invitations_deleted: z.number(),
  appointments_scrubbed: z.number(),
  payments_scrubbed: z.number(),
  reviews_scrubbed: z.number(),
  waitlist_scrubbed: z.number(),
  emails_scrubbed: z.number(),
  notifications_deleted: z.number(),
});

export type ErasureSummary = z.infer<typeof erasureSummarySchema>;

export const FORBIDDEN_MESSAGE = "Only the business owner or an admin can handle data privacy requests.";

/** database error codes mapped to the status and message the person sees */
export const PRIVACY_ERRORS: readonly { code: string; message: string; status: number }[] = [
  { code: "FORBIDDEN", message: FORBIDDEN_MESSAGE, status: 403 },
  { code: "NOT_FOUND", message: "Customer record not found.", status: 404 },
  { code: "ERASED", message: "This customer record has already been erased.", status: 409 },
  { code: "UPCOMING", message: "Cancel or finish this customer's upcoming appointments and waitlist entries before erasing their data.", status: 409 },
];

/** erasures are copied here, outside the database, so they can be repeated after a restore */
export const LEDGER_BUCKET = "privacy-ledger";

export const ledgerEntrySchema = z.object({ tenantId: z.uuid(), customerId: z.uuid(), erasedAt: z.string() });
export type LedgerEntry = z.infer<typeof ledgerEntrySchema>;

/** one small file per customer, so a retry simply overwrites the same file */
export function ledgerPath(tenantId: string, customerId: string): string {
  return `${tenantId}/${customerId}.json`;
}
