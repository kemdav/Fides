import "server-only";
import { buildDocumentList, initialsOf } from "@/lib/applications/documents";
import { listTiers } from "@/lib/applications/tiers";
import { isMailConfigured } from "@/lib/mail/mailer";
import { documentTitle, ID_TYPES, ID_TYPE_STORAGE_VALUES } from "@/lib/registration/options";
import { createAdminClient } from "@/lib/supabase/admin";
import { startOfManilaDay, type ReviewItem, type ReviewQueueData } from "./model";
import { countDecisionsSince, readApplications, readDetails, readIdBackSince, readOpenRequests, readRejections, readRejectionsFor } from "./queries";

function idTypeLabel(stored: string | undefined): string {
  if (!stored) return "—";
  return ID_TYPES.find(({ value }) => value === stored || ID_TYPE_STORAGE_VALUES[value] === stored)?.label ?? stored;
}

function changeRequestOf(row: { document_types: string[]; note: string | null; expires_at: string } | undefined) {
  return row ? { documents: row.document_types.map(documentTitle), note: row.note, expiresAt: row.expires_at } : null;
}

/** callers must have checked the admin first */
export async function loadReviewQueue(): Promise<ReviewQueueData> {
  const admin = createAdminClient();
  const now = new Date().toISOString();
  const [applications, rejections, tiers, reviewedToday, idBackSince] = await Promise.all([
    readApplications(admin),
    readRejections(admin),
    listTiers(admin),
    countDecisionsSince(admin, startOfManilaDay(now)),
    readIdBackSince(admin),
  ]);

  const [details, earlier, openRequests] = await Promise.all([
    readDetails(admin, applications.map((app) => app.id)),
    readRejectionsFor(admin, [...new Set(applications.filter((app) => app.status === "pending").map((app) => app.email))]),
    readOpenRequests(admin, applications.filter((app) => app.status === "changes_requested").map((app) => app.id)),
  ]);
  const requests = new Map(openRequests.map((row) => [row.application_id, row]));

  const identities = new Map(details.identities.map((row) => [row.application_id, row]));
  const businesses = new Map(details.businesses.map((row) => [row.application_id, row]));
  const documents = Map.groupBy(details.documents, (row) => row.application_id);
  const earlierByEmail = Map.groupBy(earlier, (row) => row.email.toLowerCase());
  const rejectionByApplication = new Map(rejections.map((row) => [row.application_id, row]));
  const planName = new Map(tiers.map((tier) => [tier.code, tier.name]));

  const items: ReviewItem[] = applications.map((app) => {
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
      emailSent: rejectionByApplication.get(app.id)?.email_sent ?? null,
    };
  });

  const live = new Set(applications.map((app) => app.id));
  for (const row of rejections) {
    if (row.application_id && live.has(row.application_id)) continue;
    const name = row.business_name ?? row.full_name;
    items.push({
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
    });
  }

  return { now, items, reviewedToday, mailConfigured: isMailConfigured() };
}
