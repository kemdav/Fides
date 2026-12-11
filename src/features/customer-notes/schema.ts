import { z } from "zod";

export const noteBody = z
  .string()
  .trim()
  .min(1, "Enter a note before saving.")
  .max(1000, "Notes must be 1,000 characters or fewer.");

export const editNoteInput = z.object({ noteId: z.uuid(), body: noteBody });
export const deleteNoteInput = z.object({ noteId: z.uuid() });
