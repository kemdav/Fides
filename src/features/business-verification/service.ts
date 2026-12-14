import "server-only";
import { randomUUID } from "node:crypto";
import type { AdminActor } from "@/lib/admin/identity";
import { ServiceError } from "@/lib/applications/errors";
import { logError } from "@/lib/log";
import { resolveTenantAccess, type TenantAccess } from "@/lib/merchant/access";
import { createAdminClient } from "@/lib/supabase/admin";
import type { createClient } from "@/lib/supabase/server";
import {
  VERIFICATION_GROUPS,
  buildGroups,
  documentTitle,
  groupOfDocument,
  lockMessage,
  type GroupView,
  type ReviewItem,
  type ReviewStatus,
  type SubmittedDocument,
  type VerificationGroupCode,
} from "./model";
import {
  VERIFICATION_BUCKET,
  insertCapability,
  readApprovedTypes,
  readDocument,
  readReviewQueue,
  readTenantCapabilities,
  readTenantDocument,
  readTenantDocuments,
  saveReview,
  saveSubmission,
} from "./queries";
import type { ReviewInput, SubmitDocumentInput, UploadTargetInput } from "./schema";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const MANAGER_ROLES = ["owner", "admin"];

export function assertCanManage(access: TenantAccess): void {
  if (!MANAGER_ROLES.includes(access.role)) {
    throw new ServiceError("Only the business owner or an admin can manage verification documents.", 403);
  }
}

export async function loadVerificationPanel(supabase: Supabase, tenantId: string): Promise<GroupView[]> {
  const [documents, capabilities] = await Promise.all([readTenantDocuments(supabase, tenantId), readTenantCapabilities(supabase, tenantId)]);
  if (documents.error || capabilities.error) {
    logError("business-verification.load", documents.error ?? capabilities.error);
    throw new ServiceError("Could not load your verification documents.", 500);
  }
  const rows: SubmittedDocument[] = documents.data.map((row) => ({
    id: row.id,
    documentType: row.document_type,
    status: row.status as ReviewStatus,
    rejectionReason: row.rejection_reason,
    fileName: row.file_name,
    updatedAt: row.updated_at,
  }));
  return buildGroups(rows, new Set(capabilities.data.map(({ capability }) => capability)));
}

export async function createUploadTarget(access: TenantAccess, input: UploadTargetInput) {
  assertCanManage(access);
  const path = `${access.tenantId}/${input.documentType}/${randomUUID()}`;
  const { data, error } = await createAdminClient().storage.from(VERIFICATION_BUCKET).createSignedUploadUrl(path);
  if (error || !data) {
    logError("business-verification.sign", error);
    throw new ServiceError("Could not start the upload. Please retry.", 503);
  }
  return { path, url: data.signedUrl };
}

export async function submitDocument(access: TenantAccess, input: SubmitDocumentInput): Promise<{ message: string }> {
  assertCanManage(access);
  const prefix = `${access.tenantId}/${input.documentType}/`;
  const objectName = input.path.slice(prefix.length);
  if (!input.path.startsWith(prefix) || !/^[0-9a-f-]{36}$/.test(objectName)) {
    throw new ServiceError("This upload does not belong to your business.", 403);
  }
  const groupCode = groupOfDocument(input.documentType);
  if (!groupCode) throw new ServiceError("Unknown document type.", 400);

  const admin = createAdminClient();
  const bucket = admin.storage.from(VERIFICATION_BUCKET);
  const { data: found, error: listError } = await bucket.list(prefix.slice(0, -1), { search: objectName, limit: 1 });
  if (listError || !found?.some((file) => file.name === objectName)) {
    throw new ServiceError("The upload did not finish. Please upload the file again.", 422);
  }

  const previous = await readTenantDocument(admin, access.tenantId, input.documentType);
  const { error } = await saveSubmission(admin, {
    tenant_id: access.tenantId,
    document_type: input.documentType,
    group_code: groupCode,
    file_name: input.name,
    storage_path: input.path,
    mime_type: input.type,
    size_bytes: input.size,
    uploaded_by: access.userId,
  });
  if (error) {
    logError("business-verification.save", error);
    await bucket.remove([input.path]);
    throw new ServiceError("Could not save the document. Please try again.", 500);
  }
  if (previous.data?.storage_path && previous.data.storage_path !== input.path) {
    const { error: removeError } = await bucket.remove([previous.data.storage_path]);
    if (removeError) logError("business-verification.cleanup", removeError);
  }
  return { message: `${documentTitle(input.documentType)} was submitted and is waiting for review.` };
}

export async function enableCapability(access: TenantAccess, supabase: Supabase, capability: VerificationGroupCode): Promise<{ message: string }> {
  assertCanManage(access);
  const group = (await loadVerificationPanel(supabase, access.tenantId)).find(({ code }) => code === capability);
  if (!group) throw new ServiceError("Unknown capability.", 400);
  if (!group.unlocked) throw new ServiceError(lockMessage(group), 409);

  const { error } = await insertCapability(createAdminClient(), access.tenantId, capability, access.userId);
  if (error) {
    if (error.message.includes("documents_not_approved")) throw new ServiceError(lockMessage(group), 409);
    logError("business-verification.enable", error);
    throw new ServiceError("Could not enable this capability.", 500);
  }
  return { message: `${group.capability} enabled.` };
}

export async function missingForCapability(tenantId: string, capability: VerificationGroupCode): Promise<string[]> {
  const { data, error } = await readApprovedTypes(createAdminClient(), tenantId);
  if (error) throw new ServiceError("Could not check your verification documents.", 500);
  const approved = new Set(data.map(({ document_type }) => document_type));
  const group = VERIFICATION_GROUPS.find(({ code }) => code === capability);
  return (group?.documents ?? []).filter((key) => !approved.has(key)).map(documentTitle);
}

export async function loadReviewItems(): Promise<ReviewItem[]> {
  const { data, error } = await readReviewQueue(createAdminClient());
  if (error) {
    logError("business-verification.queue", error);
    throw new ServiceError("Could not load submitted documents.", 500);
  }
  const rank: Record<string, number> = { pending: 0, rejected: 1, approved: 2 };
  return [...data].sort((a, b) => (rank[a.status] ?? 3) - (rank[b.status] ?? 3)).map((row) => ({
    id: row.id,
    tenantName: row.tenants?.name ?? "Unknown business",
    tenantSlug: row.tenants?.slug ?? "",
    documentType: row.document_type,
    title: documentTitle(row.document_type),
    groupTitle: VERIFICATION_GROUPS.find(({ code }) => code === row.group_code)?.title ?? row.group_code,
    fileName: row.file_name,
    status: row.status as ReviewStatus,
    rejectionReason: row.rejection_reason,
    updatedAt: row.updated_at,
  }));
}

export async function reviewDocument(admin: AdminActor, input: ReviewInput): Promise<{ message: string }> {
  const db = createAdminClient();
  const { data: row } = await readDocument(db, input.id);
  if (!row) throw new ServiceError("This document no longer exists.", 404);
  const approved = input.decision === "approve";
  const { error } = await saveReview(db, input.id, {
    status: approved ? "approved" : "rejected",
    rejection_reason: approved ? null : (input.reason ?? null),
    reviewed_by: admin.id,
  });
  if (error) {
    logError("business-verification.review", error);
    throw new ServiceError("Could not save the decision.", 500);
  }
  return { message: approved ? "Document approved." : "Document rejected." };
}

export async function createReviewLink(id: string): Promise<{ url: string; fileName: string }> {
  const db = createAdminClient();
  const { data: row } = await readDocument(db, id);
  if (!row) throw new ServiceError("This document is not available.", 404);
  const { data, error } = await db.storage.from(VERIFICATION_BUCKET).createSignedUrl(row.storage_path, 300);
  if (error || !data?.signedUrl) {
    logError("business-verification.view", error ?? new Error("Missing signed URL"));
    throw new ServiceError("The stored document file could not be found in storage.", 404);
  }
  return { url: data.signedUrl, fileName: row.file_name };
}

export type VerificationWorkspace = {
  tenantId: string;
  businessName: string;
  userName: string;
  userEmail: string;
  role: string;
  groups: GroupView[];
};

export async function loadVerificationWorkspace(supabase: Supabase, slug: string): Promise<VerificationWorkspace | null> {
  const { data: tenant } = await supabase.from("tenants").select("id, name").eq("slug", slug).maybeSingle();
  if (!tenant) return null;
  const access = await resolveTenantAccess(supabase, tenant.id);
  if (!access) return null;
  const [groups, profile, auth] = await Promise.all([
    loadVerificationPanel(supabase, tenant.id),
    supabase.from("profiles").select("full_name, email").eq("id", access.userId).maybeSingle(),
    supabase.auth.getUser(),
  ]);
  const email = auth.data.user?.email ?? profile.data?.email ?? "";
  return {
    tenantId: tenant.id,
    businessName: tenant.name,
    userName: profile.data?.full_name?.trim() || email || "Merchant user",
    userEmail: email,
    role: access.role,
    groups,
  };
}
