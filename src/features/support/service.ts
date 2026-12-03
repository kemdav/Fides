import "server-only";
import type { AdminActor } from "@/lib/admin/identity";
import { ServiceError } from "@/lib/applications/errors";
import { readPaged } from "@/lib/paging";
import { searchTerm } from "@/lib/search";
import { createAdminClient } from "@/lib/supabase/admin";
import { SUPPORT_PAGE_SIZE, type SupportFilters, type SupportItem, type SupportPage, type SupportStatus } from "./model";
import { countMessages, insertMessage, readMessages, updateStatus, type SupportRow } from "./queries";

function toItem(row: SupportRow): SupportItem {
  return { id: row.id, name: row.name, email: row.email, topic: row.topic, message: row.message, status: row.status, createdAt: row.created_at, handledAt: row.handled_at };
}

export async function loadSupportPage({ page, ...filters }: SupportFilters & { page: number }): Promise<SupportPage> {
  const admin = createAdminClient();
  const filter = { term: searchTerm(filters.query), status: filters.status };
  const result = await readPaged(page, SUPPORT_PAGE_SIZE, () => countMessages(admin, filter), (first, last) => readMessages(admin, filter, first, last));
  return { ...result, rows: result.rows.map(toItem), now: new Date().toISOString() };
}

export function countNewMessages(): Promise<number> {
  return countMessages(createAdminClient(), { term: "", status: "new" });
}

const doneLabels: Record<SupportStatus, string> = { new: "The message is back in New.", answered: "Marked as answered.", archived: "The message was archived." };

export async function setMessageStatus(id: string, status: SupportStatus, actor: AdminActor): Promise<{ message: string }> {
  if (!(await updateStatus(createAdminClient(), id, status, actor.id))) throw new ServiceError("This message no longer exists.", 404);
  return { message: doneLabels[status] };
}

/** keeps a contact form message for the inbox. the visitor has no account, so the server writes it */
export function saveSupportMessage(message: { name: string; email: string; topic: string; message: string }): Promise<void> {
  return insertMessage(createAdminClient(), message);
}
