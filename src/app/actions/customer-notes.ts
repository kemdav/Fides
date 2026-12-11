"use server";

import { revalidatePath } from "next/cache";
import { deleteNoteInput, editNoteInput } from "@/features/customer-notes/schema";
import { editNote, removeNote, type SavedNote } from "@/features/customer-notes/service";
import { merchantAction } from "@/lib/merchant/action";
import type { ActionResult } from "@/lib/result";

function refresh(): void {
  revalidatePath("/[slug]/dashboard/customers/[customerId]", "page");
  revalidatePath("/dashboard/customers");
}

export async function editCustomerNoteAction(raw: unknown): Promise<ActionResult<SavedNote>> {
  const result = await merchantAction("customer-note-edit", editNoteInput, raw, (input, access, supabase) => editNote(supabase, access, input.noteId, input.body));
  if (result.ok) refresh();
  return result;
}

export async function deleteCustomerNoteAction(raw: unknown): Promise<ActionResult<{ message: string }>> {
  const result = await merchantAction("customer-note-delete", deleteNoteInput, raw, async (input, access, supabase) => {
    await removeNote(supabase, access, input.noteId);
    return { message: "Note deleted." };
  });
  if (result.ok) refresh();
  return result;
}
