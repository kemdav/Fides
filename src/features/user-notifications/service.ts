import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { canManageBookings, workspaceRoleFromLabel } from "@/lib/merchant/workspace-roles";
import { fail, ok } from "@/lib/result";
import type { ActionResult } from "@/lib/result";
import type { Database } from "@/types/database.types";
import { toInboxItem } from "./model";
import type { InboxItem, InquiryDetails } from "./model";
import { countUnread, listRows, readInquiryRow, readTenantId, readUserId, setRead } from "./queries";
import type { Inbox } from "./queries";
import type { RecordInput, ScopeInput } from "./schema";

type Db = SupabaseClient<Database>;

export type InboxPage = {
  userId: string;
  items: InboxItem[];
  unread: number;
  hasMore: boolean;
  canOpenBookings: boolean;
};

type Resolved = { inbox: Inbox; role: string | null };

/** whose inbox this is. a team inbox needs a role in the business, taken from the server */
async function resolveInbox(db: Db, { slug, audience }: ScopeInput): Promise<ActionResult<Resolved>> {
  const userId = await readUserId(db);
  if (!userId) return fail("UNAUTHENTICATED", "Sign in to see your notifications.");
  const tenantId = await readTenantId(db, slug);
  if (!tenantId) return fail("NOT_FOUND", "This business could not be found.");
  let role: string | null = null;
  if (audience === "team") {
    const access = await resolveTenantAccess(db, tenantId);
    if (!access) return fail("FORBIDDEN", "You do not have access to this workspace.");
    role = access.role;
  }
  return ok({ inbox: { tenantId, userId, audience }, role });
}

export async function loadInbox(db: Db, scope: ScopeInput, limit: number): Promise<ActionResult<InboxPage>> {
  const resolved = await resolveInbox(db, scope);
  if (!resolved.ok) return resolved;
  const { inbox, role } = resolved.value;
  const [rows, unread] = await Promise.all([listRows(db, inbox, limit + 1), countUnread(db, inbox)]);
  return ok({
    userId: inbox.userId,
    items: rows.slice(0, limit).map((row) => toInboxItem(row, inbox.audience)),
    unread,
    hasMore: rows.length > limit,
    canOpenBookings: canManageBookings(workspaceRoleFromLabel(role ?? undefined)),
  });
}

export async function markRead(db: Db, scope: ScopeInput, id: string | null): Promise<ActionResult> {
  const resolved = await resolveInbox(db, scope);
  if (!resolved.ok) return resolved;
  await setRead(db, resolved.value.inbox, id);
  return ok(undefined);
}

export async function openInquiry(db: Db, input: RecordInput): Promise<ActionResult<InquiryDetails>> {
  const resolved = await resolveInbox(db, { slug: input.slug, audience: "team" });
  if (!resolved.ok) return resolved;
  const row = await readInquiryRow(db, resolved.value.inbox.tenantId, input.id);
  if (!row) return fail("NOT_FOUND", "This inquiry is no longer available.");
  const { created_at: receivedAt, ...details } = row;
  return ok({ ...details, receivedAt });
}
