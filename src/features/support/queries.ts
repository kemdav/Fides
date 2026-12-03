import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { AdminClient } from "@/lib/supabase/admin";
import { matchAny } from "@/lib/search";
import type { SupportFilters } from "./model";

// the generated types lack this table, so rows are parsed here instead
const untyped = (admin: AdminClient): SupabaseClient => admin;

const row = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  topic: z.string(),
  message: z.string(),
  status: z.enum(["new", "answered", "archived"]),
  created_at: z.string(),
  handled_at: z.string().nullable(),
});

export type SupportRow = z.infer<typeof row>;

function listQuery(admin: AdminClient, { term, status }: { term: string; status: SupportFilters["status"] }, head: boolean) {
  let query = untyped(admin).from("support_messages").select(head ? "id" : "*", { count: "exact", head });
  if (status !== "all") query = query.eq("status", status);
  if (term) query = query.or(matchAny(["name", "email", "topic", "message"], term));
  return query;
}

export async function countMessages(admin: AdminClient, filter: { term: string; status: SupportFilters["status"] }): Promise<number> {
  const { count, error } = await listQuery(admin, filter, true);
  if (error) throw new Error(`could not count messages: ${error.message}`);
  return count ?? 0;
}

export async function readMessages(admin: AdminClient, filter: { term: string; status: SupportFilters["status"] }, first: number, last: number): Promise<SupportRow[]> {
  const { data, error } = await listQuery(admin, filter, false).order("created_at", { ascending: filter.status === "new" }).order("id").range(first, last);
  if (error) throw new Error(`could not load messages: ${error.message}`);
  return z.array(row).parse(data ?? []);
}

export async function updateStatus(admin: AdminClient, id: string, status: "new" | "answered" | "archived", adminId: string): Promise<boolean> {
  const { data, error } = await untyped(admin)
    .from("support_messages")
    .update({ status, handled_by: status === "new" ? null : adminId, handled_at: status === "new" ? null : new Date().toISOString() })
    .eq("id", id)
    .select("id");
  if (error) throw new Error(`could not update the message: ${error.message}`);
  return (data?.length ?? 0) > 0;
}

export async function insertMessage(admin: AdminClient, message: { name: string; email: string; topic: string; message: string }): Promise<void> {
  const { error } = await untyped(admin).from("support_messages").insert(message);
  if (error) throw new Error(`could not save the message: ${error.message}`);
}
