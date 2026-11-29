import "server-only";
import type { AdminClient } from "@/lib/supabase/admin";
import type { AccountApplicationRow } from "@/types/database.types";

const PENDING_LIMIT = 500;
export const DECIDED_LIMIT = 100;
// ids travel in the url, so they are sent in batches
const BATCH = 100;

type Result<T> = { data: T[] | null; error: { message: string } | null };

function rows<T>(result: Result<T>, what: string): T[] {
  if (result.error) throw new Error(`could not load ${what}: ${result.error.message}`);
  return result.data ?? [];
}

async function inBatches<T>(values: string[], load: (batch: string[]) => PromiseLike<Result<T>>, what: string): Promise<T[]> {
  const batches: string[][] = [];
  for (let start = 0; start < values.length; start += BATCH) batches.push(values.slice(start, start + BATCH));
  const results = await Promise.all(batches.map(load));
  return results.flatMap((result) => rows(result, what));
}

export async function readApplications(admin: AdminClient): Promise<AccountApplicationRow[]> {
  const [pending, decided] = await Promise.all([
    admin.from("account_applications").select("*").in("status", ["pending", "changes_requested"]).order("submitted_at", { ascending: true }).limit(PENDING_LIMIT),
    admin
      .from("account_applications")
      .select("*")
      .in("status", ["approved", "suspended", "rejected"])
      .order("decided_at", { ascending: false, nullsFirst: false })
      .limit(DECIDED_LIMIT),
  ]);
  return [...rows(pending, "pending applications"), ...rows(decided, "decided applications")];
}

/** when the back of the id joined the form. missing_required_documents() applies the same rule. */
export async function readIdBackSince(admin: AdminClient): Promise<string | null> {
  const { data, error } = await admin.from("document_types").select("created_at").eq("code", "government_id_back").maybeSingle();
  if (error) throw new Error(`could not load document types: ${error.message}`);
  return data?.created_at ?? null;
}

export async function readRejections(admin: AdminClient) {
  return rows(await admin.from("rejected_accounts").select("*").order("rejected_at", { ascending: false }).limit(DECIDED_LIMIT), "rejections");
}

export function readRejectionsFor(admin: AdminClient, emails: string[]) {
  return inBatches(
    emails,
    (batch) => admin.from("rejected_accounts").select("application_id, email, rejected_at, rejection_reason").in("email", batch),
    "earlier rejections"
  );
}

export async function readDetails(admin: AdminClient, ids: string[]) {
  const [identities, businesses, documents] = await Promise.all([
    inBatches(ids, (batch) => admin.from("application_identities").select("*").in("application_id", batch), "identities"),
    inBatches(ids, (batch) => admin.from("application_businesses").select("*").in("application_id", batch), "businesses"),
    inBatches(ids, (batch) => admin.from("application_documents").select("*").in("application_id", batch), "documents"),
  ]);
  return { identities, businesses, documents };
}

export function readOpenRequests(admin: AdminClient, ids: string[]) {
  return inBatches(
    ids,
    (batch) => admin.from("application_change_requests").select("*").in("application_id", batch).is("used_at", null),
    "change requests"
  );
}

export async function countDecisionsSince(admin: AdminClient, since: string): Promise<number> {
  const [approved, rejected] = await Promise.all([
    admin.from("account_applications").select("id", { count: "exact", head: true }).in("status", ["approved", "suspended"]).gte("decided_at", since),
    // every rejection is recorded here first, whether or not the application has been erased yet
    admin.from("rejected_accounts").select("id", { count: "exact", head: true }).gte("rejected_at", since),
  ]);
  if (approved.error || rejected.error) throw new Error("could not count today's decisions");
  return (approved.count ?? 0) + (rejected.count ?? 0);
}
