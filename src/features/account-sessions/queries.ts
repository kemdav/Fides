import "server-only";
import type { Database } from "@/types/database.types";
import type { SupabaseClient } from "@supabase/supabase-js";

export type SessionClient = SupabaseClient<Database>;
type SessionRow = Database["public"]["Functions"]["list_own_sessions"]["Returns"][number];

export async function listSessions(client: SessionClient): Promise<SessionRow[] | null> {
  const { data, error } = await client.rpc("list_own_sessions");
  return error ? null : data;
}

export async function revokeSession(client: SessionClient, sessionId: string): Promise<boolean | null> {
  const { data, error } = await client.rpc("revoke_own_session", { p_session_id: sessionId });
  return error ? null : data;
}

export async function revokeOtherSessions(client: SessionClient): Promise<boolean> {
  const { error } = await client.auth.signOut({ scope: "others" });
  return !error;
}
