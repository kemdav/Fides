export const MANAGER_ROLES: readonly string[] = ["owner", "admin"];

/** the author edits their own note */
export function canEditNote(note: { authorId: string }, viewerId: string): boolean {
  return note.authorId === viewerId;
}

/** the author, or an owner or admin, removes a note */
export function canDeleteNote(note: { authorId: string }, viewerId: string, role: string): boolean {
  return note.authorId === viewerId || MANAGER_ROLES.includes(role);
}
