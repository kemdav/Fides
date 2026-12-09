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
  LEDGER_BUCKET,
  ledgerPath,
  PRIVACY_ERRORS,
  type ErasureSummary,
  type ExportFile,
  type ExportFormat,
} from "./model";
import { createAdminClient } from "@/lib/supabase/admin";
import { clearCleanups, isOrphaned, markLedgered, readPendingCleanups, readPrivacyLog, readUnledgered, removeAuthUser, rpcErase, rpcEraseOwn, rpcExport, writeLedgerFile } from "./queries";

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
  // best effort: the scheduled job repeats both if they fail here
  await syncErasureLedger().catch((error: unknown) => logError("customer-privacy.ledger", error));
  await finishAccountCleanups().catch((error: unknown) => logError("customer-privacy.account", error));
  return parsed.data;
}

/** copies new erasures to the ledger outside the database. safe to run again */
export async function syncErasureLedger(): Promise<number> {
  const admin = createAdminClient();
  const pending = await readUnledgered(admin);
  const done: string[] = [];
  for (const entry of pending) {
    if (!entry.customer_id) continue;
    const body = JSON.stringify({ tenantId: entry.tenant_id, customerId: entry.customer_id, erasedAt: entry.created_at });
    await writeLedgerFile(admin, LEDGER_BUCKET, ledgerPath(entry.tenant_id, entry.customer_id), body);
    done.push(entry.id);
  }
  await markLedgered(admin, done);
  return done.length;
}

/**
 * removes the sign-in accounts that an erasure left without any business. only accounts queued by an
 * erasure are ever considered, and one that still belongs to a business, staff or an application is kept
 */
export async function finishAccountCleanups(): Promise<number> {
  const admin = createAdminClient();
  const done: string[] = [];
  let removed = 0;
  for (const { log_id: logId, profile_id: profileId } of await readPendingCleanups(admin)) {
    try {
      if (await isOrphaned(admin, profileId)) {
        await removeAuthUser(admin, profileId);
        removed += 1;
      }
      done.push(logId);
    } catch (error) {
      logError("customer-privacy.cleanup", error);
    }
  }
  await clearCleanups(admin, done);
  return removed;
}

/** a customer deleting their own account: personal data leaves every business, then the login goes */
export async function deleteOwnAccount(userId: string): Promise<void> {
  const admin = createAdminClient();
  const { error } = await rpcEraseOwn(admin, userId);
  if (error) {
    if (error.message.includes("UPCOMING:")) throw new ServiceError("Cancel your upcoming bookings and waitlist entries first, then try again.", 409);
    if (error.message.includes("NOT_ELIGIBLE:")) throw new ServiceError("This account cannot be deleted here. Contact support.", 403);
    logError("customer-privacy.delete-own", error);
    throw new ServiceError("Could not delete your account. Please try again.", 500);
  }
  await removeAuthUser(admin, userId);
  await finishAccountCleanups().catch((failure: unknown) => logError("customer-privacy.account", failure));
  await syncErasureLedger().catch((failure: unknown) => logError("customer-privacy.ledger", failure));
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
