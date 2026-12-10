import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

// the signed-in user's client, so row level security still applies. the generated types predate edited_at
const untyped = (supabase: Supabase): SupabaseClient => supabase;

const noteRow = z.object({
  id: z.string(),
  author_id: z.string(),
  body: z.string(),
  created_at: z.string(),
  edited_at: z.string().nullable(),
});

export type NoteRow = z.infer<typeof noteRow>;

const COLUMNS = "id, author_id, body, created_at, edited_at";

export async function readNote(supabase: Supabase, tenantId: string, noteId: string): Promise<NoteRow | null> {
  const { data, error } = await untyped(supabase).from("customer_notes").select(COLUMNS).eq("tenant_id", tenantId).eq("id", noteId).maybeSingle();
  if (error) throw new Error(`could not load note: ${error.message}`);
  return data ? noteRow.parse(data) : null;
}

export async function updateNote(supabase: Supabase, tenantId: string, noteId: string, body: string): Promise<NoteRow | null> {
  const { data, error } = await untyped(supabase).from("customer_notes").update({ body }).eq("tenant_id", tenantId).eq("id", noteId).select(COLUMNS).maybeSingle();
  if (error) throw new Error(`could not update note: ${error.message}`);
  return data ? noteRow.parse(data) : null;
}

/** how many rows were removed; zero means row level security refused it */
export async function deleteNote(supabase: Supabase, tenantId: string, noteId: string): Promise<number> {
  const { data, error } = await untyped(supabase).from("customer_notes").delete().eq("tenant_id", tenantId).eq("id", noteId).select("id");
  if (error) throw new Error(`could not delete note: ${error.message}`);
  return data.length;
}
