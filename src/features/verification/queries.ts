import "server-only";
import type { AdminClient } from "@/lib/supabase/admin";
import { matchAny } from "@/lib/search";
import type { AccountApplicationRow } from "@/types/database.helpers";
import type { ReviewTab } from "./model";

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

type QueueFilter = { tab: ReviewTab; term: string };

function queueQuery(admin: AdminClient, { tab, term }: QueueFilter, head: boolean) {
  let query = admin.from("admin_review_list").select("id, erased, tab", { count: "exact", head }).eq("tab", tab);
  if (term) query = query.or(matchAny(["business_name", "reference_code", "owner_name", "email"], term));
  return query;
}

export async function countQueue(admin: AdminClient, filter: QueueFilter): Promise<number> {
  const { error, count } = await queueQuery(admin, filter, true);
  if (error) throw new Error(`could not count submissions: ${error.message}`);
  return count ?? 0;
}

export async function readQueueKeys(admin: AdminClient, filter: QueueFilter, oldestFirst: boolean, first: number, last: number) {
  const query = queueQuery(admin, filter, false)
    .order("sort_at", { ascending: oldestFirst })
    .order("reference_code", { ascending: oldestFirst })
    .order("id")
    .range(first, last);
  return rows(await query, "submissions");
}

export async function readQueueKey(admin: AdminClient, id: string) {
  const { data, error } = await admin.from("admin_review_list").select("id, erased, tab").eq("id", id).maybeSingle();
  if (error) throw new Error(`could not load the submission: ${error.message}`);
  return data;
}

/** waiting since before `before` */
export async function countWaiting(admin: AdminClient, before: string | null): Promise<number> {
  let query = admin.from("admin_review_list").select("id", { count: "exact", head: true }).eq("tab", "pending");
  if (before) query = query.lt("waiting_since", before);
  const { error, count } = await query;
  if (error) throw new Error(`could not count pending submissions: ${error.message}`);
  return count ?? 0;
}

export function readApplications(admin: AdminClient, ids: string[]): Promise<AccountApplicationRow[]> {
  return inBatches(ids, (batch) => admin.from("account_applications").select("*").in("id", batch), "applications");
}

/** when the back of the id joined the form. missing_required_documents() applies the same rule. */
export async function readIdBackSince(admin: AdminClient): Promise<string | null> {
  const { data, error } = await admin.from("document_types").select("created_at").eq("code", "government_id_back").maybeSingle();
  if (error) throw new Error(`could not load document types: ${error.message}`);
  return data?.created_at ?? null;
}

export function readRejections(admin: AdminClient, ids: string[]) {
  return inBatches(ids, (batch) => admin.from("rejected_accounts").select("*").in("id", batch), "rejections");
}

/** the history rows of applications that are rejected but not erased yet */
export function readRejectionsOfApplications(admin: AdminClient, applicationIds: string[]) {
  return inBatches(
    applicationIds,
    (batch) => admin.from("rejected_accounts").select("application_id, email_sent").in("application_id", batch),
    "rejection emails"
  );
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
