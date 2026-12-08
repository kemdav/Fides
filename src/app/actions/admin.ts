"use server";

// thin entry points for the admin portal. rules live in the service, the guard and
// input checks in adminAction.
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import {
  activityExportInput,
  activityPageInput,
  applicationInput,
  changePlanInput,
  documentLinkInput,
  extendInvoiceInput,
  invoiceExportInput,
  invoicePageInput,
  proofPageInput,
  receiptLinkInput,
  rejectPaymentInput,
  supportPageInput,
  supportStatusInput,
  verifyPaymentInput,
  voidInvoiceInput,
  rejectApplicationInput,
  remindersInput,
  requestChangesInput,
  reviewPageInput,
  tenantAccessInput,
  tenantExportInput,
  tenantListPageInput,
  tenantPageInput,
} from "@/features/admin/schema";
import type { ActivityEvent, ActivityPage } from "@/features/activity/model";
import { loadActivityExport, loadActivityPage } from "@/features/activity/service";
import { requestChanges, resendChangesLink } from "@/features/application-updates/service";
import { adminAction } from "@/lib/admin/action";
import type { AdminOutcome } from "@/features/admin/run";
import {
  approveApplication,
  createDocumentLink,
  deleteApplication,
  rejectApplication,
  resendApprovalEmail,
  setAccess,
  type DecisionResult,
  type DocumentLink,
} from "@/lib/applications/service";
import type { TenantEvent, TenantInvoice, TenantItem, TenantPage } from "@/features/tenants/model";
import {
  changeTenantPlan,
  loadTenantExport,
  loadTenantHistory,
  loadTenantInvoices,
  loadTenantPage,
  sendRenewalReminders,
} from "@/features/tenants/service";
import type { InvoiceItem, InvoicePage, ProofPage } from "@/features/billing/admin/model";
import {
  createReceiptLink,
  extendInvoiceDue,
  loadInvoiceExport,
  loadInvoicePage,
  loadProofPage,
  rejectPayment,
  verifyPayment,
  voidInvoice,
  type ReceiptLink,
} from "@/features/billing/admin/service";
import type { SupportPage } from "@/features/support/model";
import { loadSupportPage, setMessageStatus } from "@/features/support/service";
import { searchInput, type SearchHit } from "@/features/search/model";
import { searchAdmin } from "@/features/search/service";
import type { AdminAttention } from "@/features/notifications/model";
import { drainMailQuietly, loadAdminAttention } from "@/features/notifications/service";
import type { ReviewPage } from "@/features/verification/model";
import { loadReviewPage } from "@/features/verification/service";
import { planActiveInput, planInput } from "@/features/plans/schema";
import { savePlan, setPlanActive } from "@/features/plans/service";
import type { Paged } from "@/lib/paging";
import type { ActionResult } from "@/lib/result";

export type DecisionValue = { warning?: string };

/** pages that show plan names and prices */
function refreshPlanPages(): void {
  for (const path of ["/", "/register", "/request-account", "/llms.txt"]) revalidatePath(path);
}

/** the decision queued an email for the owner. send it once the response has gone */
function sendQueuedMail<T>(outcome: T): T {
  after(drainMailQuietly);
  return outcome;
}

/** a finished decision refreshes every admin screen */
async function decided(result: Promise<DecisionResult>): Promise<AdminOutcome<DecisionValue>> {
  const { message, warning } = await result;
  revalidatePath("/admin", "layout");
  return { value: { warning }, message };
}

export async function approveApplicationAction(input: unknown): Promise<ActionResult<DecisionValue>> {
  return adminAction("approve", applicationInput, input, ({ applicationId }, admin) => decided(approveApplication(applicationId, admin)));
}

export async function rejectApplicationAction(input: unknown): Promise<ActionResult<DecisionValue>> {
  return adminAction("reject", rejectApplicationInput, input, ({ applicationId, reason }, admin) =>
    decided(rejectApplication(applicationId, reason, admin))
  );
}

export async function requestChangesAction(input: unknown): Promise<ActionResult<DecisionValue>> {
  return adminAction("request-changes", requestChangesInput, input, ({ applicationId, documents, businessFields, note, otherDocument }, admin) =>
    decided(requestChanges(applicationId, [...new Set(documents)], [...new Set(businessFields)], note || null, admin, otherDocument || null))
  );
}

export async function resendChangesLinkAction(input: unknown): Promise<ActionResult<DecisionValue>> {
  return adminAction("resend-changes-link", applicationInput, input, ({ applicationId }) => decided(resendChangesLink(applicationId)));
}

export async function resendApprovalEmailAction(input: unknown): Promise<ActionResult<DecisionValue>> {
  return adminAction("resend-approval", applicationInput, input, ({ applicationId }) => decided(resendApprovalEmail(applicationId)));
}

export async function deleteApplicationAction(input: unknown): Promise<ActionResult<DecisionValue>> {
  return adminAction("delete-application", applicationInput, input, ({ applicationId }, admin) =>
    decided(deleteApplication(applicationId, admin))
  );
}

export async function setTenantAccessAction(input: unknown): Promise<ActionResult<DecisionValue>> {
  return adminAction("tenant-access", tenantAccessInput, input, ({ applicationIds, access, reason }, admin) =>
    decided(setAccess(applicationIds, access, reason, admin))
  );
}

export async function changeTenantPlanAction(input: unknown): Promise<ActionResult<DecisionValue>> {
  return adminAction("change-plan", changePlanInput, input, ({ applicationId, planCode, reason }, admin) =>
    decided(changeTenantPlan(applicationId, planCode, reason, admin))
  );
}

export async function sendBillingRemindersAction(input: unknown): Promise<ActionResult<DecisionValue>> {
  return adminAction("billing-reminders", remindersInput, input, ({ applicationIds }) => decided(sendRenewalReminders(applicationIds)));
}

export async function savePlanAction(input: unknown): Promise<ActionResult<DecisionValue>> {
  return adminAction("save-plan", planInput, input, async (plan, admin) => {
    const outcome = sendQueuedMail(await decided(savePlan(plan, admin)));
    refreshPlanPages();
    return outcome;
  });
}

export async function setPlanActiveAction(input: unknown): Promise<ActionResult<DecisionValue>> {
  return adminAction("plan-active", planActiveInput, input, async ({ code, active }, admin) => {
    const outcome = await decided(setPlanActive(code, active, admin));
    refreshPlanPages();
    return outcome;
  });
}

export async function documentLinkAction(input: unknown): Promise<ActionResult<DocumentLink>> {
  return adminAction("document-link", documentLinkInput, input, async ({ documentId, download }) => ({
    value: await createDocumentLink(documentId, download),
  }));
}

export async function reviewPageAction(input: unknown): Promise<ActionResult<ReviewPage>> {
  return adminAction("review-page", reviewPageInput, input, async (query) => ({ value: await loadReviewPage(query) }));
}

export async function tenantPageAction(input: unknown): Promise<ActionResult<TenantPage>> {
  return adminAction("tenant-page", tenantPageInput, input, async (query) => ({ value: await loadTenantPage(query) }));
}

export async function tenantExportAction(input: unknown): Promise<ActionResult<{ tenants: TenantItem[]; total: number }>> {
  return adminAction("tenant-export", tenantExportInput, input, async (filters) => ({ value: await loadTenantExport(filters) }));
}

export async function tenantInvoicesAction(input: unknown): Promise<ActionResult<Paged<TenantInvoice>>> {
  return adminAction("tenant-invoices", tenantListPageInput, input, async ({ applicationId, page }) => ({
    value: await loadTenantInvoices(applicationId, page),
  }));
}

export async function tenantHistoryAction(input: unknown): Promise<ActionResult<Paged<TenantEvent>>> {
  return adminAction("tenant-history", tenantListPageInput, input, async ({ applicationId, page }) => ({
    value: await loadTenantHistory(applicationId, page),
  }));
}

export async function activityPageAction(input: unknown): Promise<ActionResult<ActivityPage>> {
  return adminAction("activity-page", activityPageInput, input, async ({ page, ...filters }) => ({
    value: await loadActivityPage(filters, page),
  }));
}

export async function activityExportAction(input: unknown): Promise<ActionResult<{ events: ActivityEvent[]; total: number }>> {
  return adminAction("activity-export", activityExportInput, input, async (filters) => ({
    value: await loadActivityExport(filters),
  }));
}


export async function proofPageAction(input: unknown): Promise<ActionResult<ProofPage>> {
  return adminAction("proof-page", proofPageInput, input, async ({ page, ...filters }) => ({ value: await loadProofPage({ ...filters, page }) }));
}

export async function invoicePageAction(input: unknown): Promise<ActionResult<InvoicePage>> {
  return adminAction("invoice-page", invoicePageInput, input, async ({ page, ...filters }) => ({ value: await loadInvoicePage({ ...filters, page }) }));
}

export async function invoiceExportAction(input: unknown): Promise<ActionResult<{ invoices: InvoiceItem[]; total: number }>> {
  return adminAction("invoice-export", invoiceExportInput, input, async (filters) => ({ value: await loadInvoiceExport(filters) }));
}

export async function receiptLinkAction(input: unknown): Promise<ActionResult<ReceiptLink>> {
  return adminAction("receipt-link", receiptLinkInput, input, async ({ submissionId, download }) => ({
    value: await createReceiptLink(submissionId, download),
  }));
}

export async function verifyPaymentAction(input: unknown): Promise<ActionResult<DecisionValue>> {
  return adminAction("verify-payment", verifyPaymentInput, input, ({ submissionId, amountCents }, admin) =>
    decided(verifyPayment(submissionId, amountCents, admin)).then(sendQueuedMail)
  );
}

export async function rejectPaymentAction(input: unknown): Promise<ActionResult<DecisionValue>> {
  return adminAction("reject-payment", rejectPaymentInput, input, ({ submissionId, reason }, admin) =>
    decided(rejectPayment(submissionId, reason, admin)).then(sendQueuedMail)
  );
}

export async function supportPageAction(input: unknown): Promise<ActionResult<SupportPage>> {
  return adminAction("support-page", supportPageInput, input, async (filters) => ({ value: await loadSupportPage(filters) }));
}

export async function setSupportStatusAction(input: unknown): Promise<ActionResult<DecisionValue>> {
  return adminAction("support-status", supportStatusInput, input, ({ id, status }, admin) => decided(setMessageStatus(id, status, admin)));
}

export async function searchAction(input: unknown): Promise<ActionResult<SearchHit[]>> {
  return adminAction("search", searchInput, input, async ({ query }) => ({ value: await searchAdmin(query) }));
}

export async function attentionAction(): Promise<ActionResult<AdminAttention>> {
  return adminAction("attention", z.object({}), {}, async () => ({ value: await loadAdminAttention() }));
}

export async function voidInvoiceAction(input: unknown): Promise<ActionResult<DecisionValue>> {
  return adminAction("void-invoice", voidInvoiceInput, input, ({ invoiceId, reason }, admin) => decided(voidInvoice(invoiceId, reason, admin)));
}

export async function extendInvoiceAction(input: unknown): Promise<ActionResult<DecisionValue>> {
  return adminAction("extend-invoice", extendInvoiceInput, input, ({ invoiceId, dueDate, reason }, admin) =>
    decided(extendInvoiceDue(invoiceId, dueDate, reason, admin))
  );
}
