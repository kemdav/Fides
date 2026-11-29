"use server";

// thin entry points for the report screens
import { reportAccess } from "@/features/reports/access";
import type { LedgerPage, LedgerRow, ReportSummary } from "@/features/reports/model";
import { ledgerExportInput, ledgerPageInput, reportSummaryInput } from "@/features/reports/schema";
import { loadLedgerExport, loadLedgerPage, loadReportSummary } from "@/features/reports/service";
import { logError } from "@/lib/log";
import { fail, ok, type ActionResult } from "@/lib/result";
import type { z } from "zod";

type Access = NonNullable<Awaited<ReturnType<typeof reportAccess>>>;

async function guarded<S extends z.ZodType<{ tenantId: string }>, T>(
  name: string,
  schema: S,
  input: unknown,
  work: (data: z.output<S>, access: Access) => Promise<T>
): Promise<ActionResult<T>> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return fail("VALIDATION", "Check the dates and filters and try again.");
  try {
    const access = await reportAccess(parsed.data.tenantId);
    if (!access) return fail("FORBIDDEN", "Only the owner or an admin can see reports.");
    return ok(await work(parsed.data, access));
  } catch (error) {
    logError(`reports.${name}`, error);
    return fail("INTERNAL", "The report could not be loaded.");
  }
}

export async function reportSummaryAction(input: unknown): Promise<ActionResult<ReportSummary>> {
  return guarded("summary", reportSummaryInput, input, (data, access) => loadReportSummary(access.supabase, access.tenantId, data));
}

export async function ledgerPageAction(input: unknown): Promise<ActionResult<LedgerPage>> {
  return guarded("ledger", ledgerPageInput, input, (data, access) => loadLedgerPage(access.supabase, access.tenantId, data));
}

export async function ledgerExportAction(input: unknown): Promise<ActionResult<{ rows: LedgerRow[]; total: number }>> {
  return guarded("ledger-export", ledgerExportInput, input, (data, access) => loadLedgerExport(access.supabase, access.tenantId, data));
}
