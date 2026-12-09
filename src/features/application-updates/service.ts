import "server-only";
import { randomUUID } from "node:crypto";
import type { AdminActor } from "@/lib/admin/identity";
import { prepareDocument, safeFileName } from "@/lib/applications/documents";
import { ServiceError } from "@/lib/applications/service";
import { loadStagedDocuments } from "@/lib/applications/staged-documents";
import { publicEnv } from "@/lib/env";
import { logError } from "@/lib/log";
import { sendChangesRequestedEmail } from "@/lib/mail/emails";
import { ALL_DOCUMENTS, DOCUMENT_BUCKET, documentByteLimit, namedDocumentTitle, OTHER_DOCUMENT_KEY, type DocumentKey } from "@/lib/registration/options";
import { createAdminClient, type AdminClient } from "@/lib/supabase/admin";
import { LINK_DAYS, UPDATE_PATH } from "./constants";
import { BUSINESS_FIELDS, businessFieldLabel, businessValueProblem, type BusinessFieldKey } from "./fields";
import { hashLinkToken, linkState, newLink } from "./link";
import { findOpenRequest, findRequestByHash, readApplicant, readBusinessValues, readDocumentPaths } from "./queries";

type Result = { message: string; warning?: string };

const DECISION_ERRORS: Record<string, [message: string, status: number]> = {
  APPLICATION_NOT_FOUND: ["This application no longer exists.", 404],
  APPLICATION_NOT_PENDING: ["Only pending applications can be sent back.", 409],
  DOCUMENT_UNKNOWN: ["One of those documents is not recognised.", 400],
  FIELD_UNKNOWN: ["One of those business details is not recognised.", 400],
  NOTHING_REQUESTED: ["Choose at least one document or business detail.", 400],
  DETAILS_MISMATCH: ["Fill in every detail on the list, and only those.", 400],
  LINK_INVALID: ["This link has expired or was already used.", 409],
  DOCUMENTS_MISMATCH: ["Upload every document on the list, and only those.", 400],
};

function failed(error: { message: string }, fallback: string): never {
  const known = DECISION_ERRORS[error.message];
  if (known) throw new ServiceError(known[0], known[1]);
  logError("application-updates", error);
  throw new ServiceError(fallback, 500);
}

type Applicant = NonNullable<Awaited<ReturnType<typeof readApplicant>>>;

async function emailLink(applicant: Applicant, token: string, documentTypes: string[], businessFields: string[], note: string | null, otherLabel: string | null): Promise<boolean> {
  try {
    await sendChangesRequestedEmail({
      to: applicant.email,
      ownerName: applicant.ownerName,
      businessName: applicant.businessName,
      documents: documentTypes.map((key) => namedDocumentTitle(key, otherLabel)),
      details: businessFields.map(businessFieldLabel),
      note,
      url: `${publicEnv.siteUrl.replace(/\/$/, "")}${UPDATE_PATH}?token=${token}`,
      days: LINK_DAYS,
      referenceCode: applicant.reference_code,
    });
    return true;
  } catch (error) {
    logError("application-updates.email", error);
    return false;
  }
}

export async function requestChanges(applicationId: string, chosen: string[], businessFields: string[], note: string | null, actor: AdminActor, otherLabel: string | null = null): Promise<Result> {
  const documentTypes = otherLabel ? [...new Set([...chosen, OTHER_DOCUMENT_KEY])] : chosen;
  const admin = createAdminClient();
  const applicant = await readApplicant(admin, applicationId);
  if (!applicant) throw new ServiceError("This application no longer exists.", 404);

  const link = newLink();
  const { error } = await admin.rpc("request_application_changes", {
    p_application_id: applicationId,
    p_actor_id: actor.id,
    p_actor_name: actor.displayName,
    p_document_types: documentTypes,
    p_business_fields: businessFields,
    p_note: note,
    p_token_hash: link.tokenHash,
    p_expires_at: link.expiresAt,
    p_other_label: otherLabel ?? undefined,
  });
  if (error) failed(error, "Could not send the application back.");

  const asked = [
    documentTypes.length ? `upload ${documentTypes.length === 1 ? "a document" : "documents"}` : null,
    businessFields.length ? "correct their business details" : null,
  ]
    .filter(Boolean)
    .join(" and ");
  const message = `${applicant.businessName} was asked to ${asked}.`;
  return (await emailLink(applicant, link.token, documentTypes, businessFields, note, otherLabel))
    ? { message: `${message} They were emailed a link that works for ${LINK_DAYS} days.` }
    : { message, warning: "The email could not be sent. Use \"Send a new link\" to try again." };
}

/** replaces the link and emails it. on a mail failure the previous link keeps working. */
async function sendFreshLink(admin: AdminClient, applicationId: string): Promise<boolean> {
  const [applicant, current] = await Promise.all([readApplicant(admin, applicationId), findOpenRequest(admin, applicationId)]);
  if (!applicant || !current) throw new ServiceError("There is no open request for this application.", 409);

  const link = newLink();
  const { data: renewed, error } = await admin.rpc("renew_change_link", {
    p_application_id: applicationId,
    p_token_hash: link.tokenHash,
    p_expires_at: link.expiresAt,
  });
  if (error) failed(error, "Could not create a new link.");
  if (!renewed) throw new ServiceError("There is no open request for this application.", 409);

  if (await emailLink(applicant, link.token, current.document_types, current.business_fields, current.note, current.other_label)) return true;
  const { error: restoreError } = await admin.rpc("renew_change_link", {
    p_application_id: applicationId,
    p_token_hash: current.token_hash,
    p_expires_at: current.expires_at,
  });
  if (restoreError) logError("application-updates.restore", restoreError);
  return false;
}

/**
 * for an applicant who has just proved their password: the address of their own update page.
 * it replaces the emailed link, because only the hash of that one is stored.
 */
export async function openOwnUpdatePath(applicationId: string): Promise<string | null> {
  const link = newLink();
  const { data: renewed, error } = await createAdminClient().rpc("renew_change_link", {
    p_application_id: applicationId,
    p_token_hash: link.tokenHash,
    p_expires_at: link.expiresAt,
  });
  if (error) {
    logError("application-updates.sign-in", error);
    return null;
  }
  return renewed ? `${UPDATE_PATH}?token=${link.token}` : null;
}

export async function resendChangesLink(applicationId: string): Promise<Result> {
  if (!(await sendFreshLink(createAdminClient(), applicationId))) {
    throw new ServiceError("The email could not be sent. Please try again.", 502);
  }
  return { message: `A new link was emailed. It works for ${LINK_DAYS} days.` };
}

export type UpdateRequestView =
  | {
      state: "open";
      businessName: string;
      referenceCode: string;
      note: string | null;
      expiresAt: string;
      documents: { key: DocumentKey; title: string; hint: string; maxBytes: number }[];
      fields: { key: BusinessFieldKey; label: string; value: string; max: number }[];
    }
  | { state: "expired" }
  | { state: "invalid" };

function requestedDocuments(documentTypes: string[]) {
  return ALL_DOCUMENTS.filter(({ key }) => documentTypes.includes(key));
}

async function lookUp(admin: AdminClient, token: string) {
  const request = await findRequestByHash(admin, hashLinkToken(token));
  const applicant = request ? await readApplicant(admin, request.application_id) : null;
  return { request, applicant, state: linkState(request, applicant?.status) };
}

/** what the holder of a link may see: the business name and what to upload, nothing else */
export async function openUpdateRequest(token: string): Promise<UpdateRequestView> {
  const admin = createAdminClient();
  const { request, applicant, state } = await lookUp(admin, token);
  if (state !== "open" || !request || !applicant) return { state: state === "expired" ? "expired" : "invalid" };
  const current = request.business_fields.length ? await readBusinessValues(admin, request.application_id) : null;
  return {
    state: "open",
    businessName: applicant.businessName,
    referenceCode: applicant.reference_code,
    note: request.note,
    expiresAt: request.expires_at,
    documents: requestedDocuments(request.document_types).map(({ key, hint }) => ({
      key,
      title: namedDocumentTitle(key, request.other_label),
      hint: key === OTHER_DOCUMENT_KEY && request.other_label ? "Upload the document we named above." : hint,
      maxBytes: documentByteLimit(key),
    })),
    fields: BUSINESS_FIELDS.filter((field) => request.business_fields.includes(field.key)).map((field) => ({
      key: field.key,
      label: field.label,
      max: field.max,
      value: String(current?.[field.key] ?? ""),
    })),
  };
}

/** only an expired link can ask for another one, and it goes to the address on the application */
export async function renewExpiredLink(token: string): Promise<void> {
  const admin = createAdminClient();
  const { request, state } = await lookUp(admin, token);
  if (state !== "expired" || !request) throw new ServiceError("This link cannot be renewed. Use the newest email from us.", 409);
  if (!(await sendFreshLink(admin, request.application_id))) {
    throw new ServiceError("We could not send the email. Please try again later.", 502);
  }
}

export async function submitUpdate(
  token: string,
  documents: Record<string, { path: string; name: string }>,
  business: Partial<Record<BusinessFieldKey, string>>
): Promise<void> {
  const admin = createAdminClient();
  const { request, state } = await lookUp(admin, token);
  if (state !== "open" || !request) throw new ServiceError("This link has expired or was already used.", 409);

  const asked = request.business_fields;
  const given = Object.keys(business);
  if (given.length !== asked.length || !asked.every((key) => given.includes(key))) throw new ServiceError("Fill in every detail on the list.", 422);
  const details: Record<string, string> = {};
  for (const { key } of BUSINESS_FIELDS) {
    if (!asked.includes(key)) continue;
    const value = (business[key] ?? "").trim();
    const problem = businessValueProblem(key, value);
    if (problem) throw new ServiceError(`${businessFieldLabel(key)}: ${problem}`, 422);
    details[key] = value;
  }

  const wanted = requestedDocuments(request.document_types);
  const staged = await loadStagedDocuments(JSON.stringify(documents), wanted);
  const bucket = admin.storage.from(DOCUMENT_BUCKET);
  const previous = await readDocumentPaths(admin, request.application_id, request.document_types);
  const added: string[] = [];

  try {
    const rows = [];
    for (const { key } of wanted) {
      const file = staged.documents[key];
      if (!file) throw new ServiceError(`Upload ${namedDocumentTitle(key, request.other_label)} again.`, 422);
      const document = await prepareDocument(key, file);
      // a new name each time, so the old file survives if anything below fails
      const path = `${request.application_id}/${key}-${randomUUID()}.${document.extension}`;
      const { error } = await bucket.upload(path, document.bytes, { contentType: document.mime });
      if (error) failed(error, `Could not save ${namedDocumentTitle(key, request.other_label)}.`);
      added.push(path);
      rows.push({
        document_type: key,
        file_name: safeFileName(file.name),
        storage_path: path,
        mime_type: document.mime,
        size_bytes: document.bytes.length,
      });
    }

    const { error } = await admin.rpc("submit_application_changes", { p_token_hash: request.token_hash, p_documents: rows, p_business: details });
    if (error) failed(error, "Could not save your documents. Please try again.");
  } catch (error) {
    if (added.length) await bucket.remove(added);
    throw error;
  }

  if (previous.length) {
    const { error } = await bucket.remove(previous);
    if (error) logError("application-updates.cleanup", error);
  }
  await staged.cleanup();
}
