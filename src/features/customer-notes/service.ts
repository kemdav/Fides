import "server-only";
import { ServiceError } from "@/lib/applications/errors";
import type { TenantAccess } from "@/lib/merchant/access";
import type { createClient } from "@/lib/supabase/server";
import { canDeleteNote, canEditNote } from "./model";
import { deleteNote, readNote, updateNote } from "./queries";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export type SavedNote = { id: string; body: string; editedAt: string | null };

async function existingNote(supabase: Supabase, access: TenantAccess, noteId: string) {
  const note = await readNote(supabase, access.tenantId, noteId);
  if (!note) throw new ServiceError("This note no longer exists.", 404);
  return { id: note.id, authorId: note.author_id, body: note.body };
}

export async function editNote(supabase: Supabase, access: TenantAccess, noteId: string, body: string): Promise<SavedNote> {
  const note = await existingNote(supabase, access, noteId);
  if (!canEditNote(note, access.userId)) throw new ServiceError("You can only edit notes you wrote.", 403);
  if (note.body === body) return { id: note.id, body, editedAt: null };
  const saved = await updateNote(supabase, access.tenantId, noteId, body);
  if (!saved) throw new ServiceError("You can only edit notes you wrote.", 403);
  return { id: saved.id, body: saved.body, editedAt: saved.edited_at };
}

export async function removeNote(supabase: Supabase, access: TenantAccess, noteId: string): Promise<void> {
  const note = await existingNote(supabase, access, noteId);
  if (!canDeleteNote(note, access.userId, access.role)) {
    throw new ServiceError("Only the author, an owner or an admin can delete this note.", 403);
  }
  if ((await deleteNote(supabase, access.tenantId, noteId)) === 0) {
    throw new ServiceError("Only the author, an owner or an admin can delete this note.", 403);
  }
}
