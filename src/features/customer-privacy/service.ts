import "server-only";
import { ServiceError } from "@/lib/applications/errors";
import { logError } from "@/lib/log";
import type { TenantAccess } from "@/lib/merchant/access";
import type { createClient } from "@/lib/supabase/server";
import type { CustomerPrivacyLogItem } from "@/types/customers";
import { MANAGER_ROLES } from "@/features/customer-notes/model";
import {
  buildExportFile,
  customerExportSchema,
  erasureSummarySchema,
  FORBIDDEN_MESSAGE,
  PRIVACY_ERRORS,
  type ErasureSummary,
  type ExportFile,
  type ExportFormat,
} from "./model";
import { readPrivacyLog, rpcErase, rpcExport } from "./queries";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export function canHandlePrivacy(role: string): boolean {
  return MANAGER_ROLES.includes(role);
}

function assertManager(access: TenantAccess): void {
  if (!canHandlePrivacy(access.role)) throw new ServiceError(FORBIDDEN_MESSAGE, 403);
}

function privacyError(event: string, error: { message: string }): ServiceError {
  const known = PRIVACY_ERRORS.find(({ code }) => error.message.includes(`${code}:`));
  if (known) return new ServiceError(known.message, known.status);
  logError(event, error);
  return new ServiceError("Could not complete this request. Please try again.", 500);
}

/** a data access request: everything held about one customer, in a file */
export async function exportCustomerData(supabase: Supabase, access: TenantAccess, customerId: string, format: ExportFormat): Promise<ExportFile> {
  assertManager(access);
  const { data, error } = await rpcExport(supabase, access.tenantId, customerId);
  if (error) throw privacyError("customer-privacy.export", error);
  const parsed = customerExportSchema.safeParse(data);
  if (!parsed.success) {
    logError("customer-privacy.export-shape", parsed.error);
    throw new ServiceError("Could not prepare the export. Please try again.", 500);
  }
  return buildExportFile(parsed.data, format);
}

/** removes personal data and keeps the anonymised appointments and payments */
export async function eraseCustomerData(supabase: Supabase, access: TenantAccess, customerId: string): Promise<ErasureSummary> {
  assertManager(access);
  const { data, error } = await rpcErase(supabase, access.tenantId, customerId);
  if (error) throw privacyError("customer-privacy.erase", error);
  const parsed = erasureSummarySchema.safeParse(data);
  if (!parsed.success) {
    logError("customer-privacy.erase-shape", parsed.error);
    throw new ServiceError("The data was erased but the summary could not be read.", 500);
  }
  return parsed.data;
}

export async function loadPrivacyLog(supabase: Supabase, access: TenantAccess, customerId: string): Promise<CustomerPrivacyLogItem[]> {
  if (!canHandlePrivacy(access.role)) return [];
  try {
    const rows = await readPrivacyLog(supabase, access.tenantId, customerId);
    return rows.map((row) => ({ id: row.id, kind: row.kind, createdAt: row.created_at }));
  } catch (error) {
    logError("customer-privacy.log", error);
    return [];
  }
}
