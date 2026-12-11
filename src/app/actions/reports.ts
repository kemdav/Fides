"use server";

// thin entry points for the report screens
import { reportAccess, type ReportAccess } from "@/features/reports/access";
import type { LedgerPage, LedgerRow, ReportSummary, TaxClass } from "@/features/reports/model";
import { ledgerExportInput, ledgerPageInput, reportSummaryInput, taxClassificationInput } from "@/features/reports/schema";
import { assertReportBranch, loadLedgerExport, loadLedgerPage, loadReportBranches, loadReportSummary, saveTaxClassification } from "@/features/reports/service";
import { ServiceError } from "@/lib/applications/errors";
import { logError } from "@/lib/log";
import { limitByClient, MINUTES } from "@/lib/rate-limit";
import { fail, ok, type ActionResult } from "@/lib/result";
import type { z } from "zod";

const EXPORT_LIMIT = { limit: 20, windowMs: 5 * MINUTES };

async function guarded<S extends z.ZodType<{ tenantId: string; branchId?: string | null }>, T>(
  name: string,
  schema: S,
  input: unknown,
  work: (data: z.output<S>, access: ReportAccess) => Promise<T>,
  options?: { ownerOnly?: boolean; rateLimit?: { scope: string; rule: typeof EXPORT_LIMIT } }
): Promise<ActionResult<T>> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return fail("VALIDATION", "Check the dates and filters and try again.");
  try {
    const access = await reportAccess(parsed.data.tenantId);
    if (!access) return fail("FORBIDDEN", "Only the owner or an admin can see reports.");
    if (options?.ownerOnly && access.role !== "owner") {
      return fail("FORBIDDEN", "Only the business owner can update tax classification.");
    }
    if (options?.rateLimit && (await limitByClient(options.rateLimit.scope, options.rateLimit.rule, access.tenantId))) {
      return fail("RATE_LIMITED", "Too many exports in a short time. Please wait a few minutes and try again.");
    }
    await assertReportBranch(access.tenantId, access.userId, parsed.data.branchId ?? null);
    return ok(await work(parsed.data, access));
  } catch (error) {
    if (error instanceof ServiceError && error.status === 403) return fail("FORBIDDEN", error.message);
    logError(`reports.${name}`, error);
    return fail("INTERNAL", "The report could not be loaded.");
  }
}

export async function reportSummaryAction(input: unknown): Promise<ActionResult<ReportSummary>> {
  return guarded("summary", reportSummaryInput, input, (data, access) => loadReportSummary(access.supabase, access.tenantId, data));
}

export async function ledgerPageAction(input: unknown): Promise<ActionResult<LedgerPage>> {
  return guarded("ledger", ledgerPageInput, input, async (data, access) =>
    loadLedgerPage(access.supabase, access.tenantId, data, await loadReportBranches(access.tenantId, access.userId)));
}

export async function ledgerExportAction(input: unknown): Promise<ActionResult<{ rows: LedgerRow[]; total: number }>> {
  return guarded(
    "ledger-export",
    ledgerExportInput,
    input,
    (data, access) => loadLedgerExport(access.supabase, access.tenantId, data),
    { rateLimit: { scope: "reports:ledger-export", rule: EXPORT_LIMIT } }
  );
}

export async function updateReportTaxClassificationAction(input: unknown): Promise<ActionResult<TaxClass>> {
  return guarded(
    "tax-classification",
    taxClassificationInput,
    input,
    (data, access) => saveTaxClassification(access.supabase, access.tenantId, data.taxClass),
    { ownerOnly: true }
  );
}
