import "server-only";
import { businessFieldLabel } from "@/features/application-updates/fields";
import { buildDocumentList, initialsOf } from "@/lib/applications/documents";
import { listTiers } from "@/lib/applications/tiers";
import { isMailConfigured } from "@/lib/mail/mailer";
import { namedDocumentTitle, ID_TYPES, ID_TYPE_STORAGE_VALUES } from "@/lib/registration/options";
import { createAdminClient, type AdminClient } from "@/lib/supabase/admin";
import { manilaMidnight } from "@/lib/manila";
import { readPaged } from "@/lib/paging";
import { searchTerm } from "@/lib/search";
import type { AccountApplicationRow, RejectedAccountRow } from "@/types/database.helpers";
import {
  REVIEW_PAGE_SIZE,
  REVIEW_TARGET_DAYS,
  defaultSort,
  type ReviewItem,
  type ReviewPage,
  type ReviewQuery,
  type ReviewStats,
  type ReviewTab,
  type ReviewWorkspaceData,
} from "./model";
import {
  countDecisionsSince,
  countQueue,
  countWaiting,
  readApplications,
  readDetails,
  readIdBackSince,
  readOpenRequests,
  readQueueKey,
  readQueueKeys,
  readRejections,
  readRejectionsFor,
  readRejectionsOfApplications,
} from "./queries";

function isTab(value: string | null | undefined): value is ReviewTab {
  return value === "pending" || value === "changes_requested" || value === "approved" || value === "rejected";
}

function idTypeLabel(stored: string | undefined): string {
  if (!stored) return "—";
  return ID_TYPES.find(({ value }) => value === stored || ID_TYPE_STORAGE_VALUES[value] === stored)?.label ?? stored;
}

function changeRequestOf(row: { document_types: string[]; business_fields: string[]; other_label: string | null; note: string | null; expires_at: string } | undefined) {
  return row
    ? { documents: row.document_types.map((key) => namedDocumentTitle(key, row.other_label)), details: row.business_fields.map(businessFieldLabel), note: row.note, expiresAt: row.expires_at }
    : null;
}

async function applicationItems(admin: AdminClient, applications: AccountApplicationRow[], planName: Map<string, string>): Promise<ReviewItem[]> {
  if (!applications.length) return [];
  const idsWith = (status: string) => applications.filter((app) => app.status === status).map((app) => app.id);
  const [details, earlier, openRequests, emails, idBackSince] = await Promise.all([
    readDetails(admin, applications.map((app) => app.id)),
    readRejectionsFor(admin, [...new Set(applications.filter((app) => app.status === "pending").map((app) => app.email))]),
    readOpenRequests(admin, idsWith("changes_requested")),
    readRejectionsOfApplications(admin, idsWith("rejected")),
    readIdBackSince(admin),
  ]);
  const requests = new Map(openRequests.map((row) => [row.application_id, row]));
  const identities = new Map(details.identities.map((row) => [row.application_id, row]));
  const businesses = new Map(details.businesses.map((row) => [row.application_id, row]));
  const documents = Map.groupBy(details.documents, (row) => row.application_id);
  const earlierByEmail = Map.groupBy(earlier, (row) => row.email.toLowerCase());
  const emailSent = new Map(emails.map((row) => [row.application_id, row.email_sent]));

  return applications.map((app) => {
    const identity = identities.get(app.id);
    const business = businesses.get(app.id);
    const name = business?.business_name ?? app.full_name;
    return {
      id: app.id,
      status: app.status,
      reference: app.reference_code,
      initials: initialsOf(name),
      business: name,
      category: business?.business_type ?? "Service business",
      owner: identity?.owner_legal_name ?? app.full_name,
      email: app.email,
      phone: app.phone ?? "—",
      location: business ? `${business.city}, ${business.province}` : "—",
      address: business ? `${business.street_address}, ${business.city}, ${business.province} ${business.zip_code}` : "—",
      plan: planName.get(app.plan_code) ?? app.plan_code,
      establishedYear: business?.established_year ?? null,
      requestedSlug: business?.requested_slug ?? null,
      dateOfBirth: identity?.date_of_birth ?? null,
      idType: idTypeLabel(identity?.id_type),
      submittedAt: app.submitted_at,
      waitingSince: app.resubmitted_at ?? app.submitted_at,
      resubmittedAt: app.resubmitted_at,
      changeRequest: changeRequestOf(requests.get(app.id)),
      decidedAt: app.status === "pending" || app.status === "changes_requested" ? null : (app.decided_at ?? app.approved_at ?? app.reviewed_at),
      decidedBy: app.status === "pending" || app.status === "changes_requested" ? null : app.reviewed_by,
      reason: app.status === "rejected" ? app.review_notes : null,
      documents: buildDocumentList(
        documents.get(app.id) ?? [],
        business?.business_type ?? "",
        idBackSince !== null && Date.parse(app.submitted_at) >= Date.parse(idBackSince)
      ),
      previousRejections: (earlierByEmail.get(app.email.toLowerCase()) ?? [])
        .filter((row) => row.application_id !== app.id)
        .map((row) => ({ rejectedAt: row.rejected_at, reason: row.rejection_reason })),
      erasePending: app.status === "rejected",
      emailSent: emailSent.get(app.id) ?? null,
    };
  });
}

/** a rejected application that has been erased: only the history record is left */
function historyItem(row: RejectedAccountRow, planName: Map<string, string>): ReviewItem {
  const name = row.business_name ?? row.full_name;
  return {
    id: row.id,
    status: "rejected",
    reference: row.reference_code ?? "—",
    initials: initialsOf(name),
    business: name,
    category: row.business_type ?? "Service business",
    owner: row.owner_legal_name ?? row.full_name,
    email: row.email,
    phone: row.phone ?? "—",
    location: row.location ?? "—",
    address: "—",
    plan: (row.plan_code ? planName.get(row.plan_code) : undefined) ?? row.plan_code ?? "—",
    establishedYear: null,
    requestedSlug: null,
    dateOfBirth: null,
    idType: "—",
    submittedAt: row.submitted_at ?? row.rejected_at,
    waitingSince: row.submitted_at ?? row.rejected_at,
    resubmittedAt: null,
    changeRequest: null,
    decidedAt: row.rejected_at,
    decidedBy: row.rejected_by,
    reason: row.rejection_reason,
    documents: [],
    previousRejections: [],
    erasePending: false,
    emailSent: row.email_sent,
  };
}

/** full items for one page of keys, in the same order */
async function itemsFor(admin: AdminClient, keys: { id: string | null; erased: boolean | null }[]): Promise<ReviewItem[]> {
  const ids = (erased: boolean) => keys.flatMap((key) => (key.id && Boolean(key.erased) === erased ? [key.id] : []));
  const [tiers, applications, history] = await Promise.all([listTiers(admin), readApplications(admin, ids(false)), readRejections(admin, ids(true))]);
  const planName = new Map(tiers.map((tier) => [tier.code, tier.name]));
  const items = [...(await applicationItems(admin, applications, planName)), ...history.map((row) => historyItem(row, planName))];
  const byId = new Map(items.map((item) => [item.id, item]));
  return keys.flatMap((key) => (key.id ? (byId.get(key.id) ?? []) : []));
}

/** callers must have checked the admin first, as for every read here */
export async function loadReviewPage({ tab, query, sort, page }: ReviewQuery): Promise<ReviewPage> {
  const admin = createAdminClient();
  const filter = { tab, term: searchTerm(query) };
  const [result, pending] = await Promise.all([
    readPaged(
      page,
      REVIEW_PAGE_SIZE,
      () => countQueue(admin, filter),
      (first, last) => readQueueKeys(admin, filter, sort === "oldest", first, last)
    ),
    countWaiting(admin, null),
  ]);
  const items = await itemsFor(admin, result.rows);
  return { now: new Date().toISOString(), tab, items, total: result.total, page: result.page, pages: result.pages, pending };
}

export async function loadReviewStats(): Promise<ReviewStats> {
  const admin = createAdminClient();
  const now = new Date().toISOString();
  const [pending, overdue, reviewedToday] = await Promise.all([
    countWaiting(admin, null),
    // overdue means more calendar days than the target, so anything from before that many days ago
    countWaiting(admin, manilaMidnight(now, REVIEW_TARGET_DAYS)),
    countDecisionsSince(admin, manilaMidnight(now)),
  ]);
  return { pending, overdue, reviewedToday };
}

export async function loadReviewWorkspace(submissionId: string | undefined): Promise<ReviewWorkspaceData> {
  const admin = createAdminClient();
  // an id from the url that is not a uuid simply selects nothing
  const key = submissionId && /^[0-9a-f-]{36}$/i.test(submissionId) ? await readQueueKey(admin, submissionId) : null;
  const tab: ReviewTab = isTab(key?.tab) ? key.tab : "pending";
  const [initial, stats, selected] = await Promise.all([
    loadReviewPage({ tab, query: "", sort: defaultSort(tab), page: 1 }),
    loadReviewStats(),
    key ? itemsFor(admin, [key]) : Promise.resolve([]),
  ]);
  return { initial, stats, selected: selected[0] ?? null, mailConfigured: isMailConfigured() };
}
