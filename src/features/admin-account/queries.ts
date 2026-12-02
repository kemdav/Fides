import "server-only";
import type { AdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function saveDisplayName(admin: AdminClient, userId: string, displayName: string): Promise<void> {
  const { error } = await admin.from("platform_admins").update({ display_name: displayName }).eq("user_id", userId).eq("active", true);
  if (error) throw new Error(`could not save the name: ${error.message}`);
}

/** signs in again with the password, which also refreshes this session */
export async function passwordIsRight(email: string, password: string): Promise<boolean> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  return !error;
}

export async function savePassword(password: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw new Error(`could not save the password: ${error.status ?? "failed"}`);
}

/** signs the account out everywhere except here, so a stolen session stops working */
export async function endOtherSessions(): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut({ scope: "others" });
  if (error) throw new Error(`could not end other sessions: ${error.status ?? "failed"}`);
}
