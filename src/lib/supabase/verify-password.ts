import "server-only";
import { createClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env";

/** checks a password on a throwaway client so the real session is left alone */
export async function passwordIsRight(email: string, password: string): Promise<boolean> {
  const detached = createClient(publicEnv.supabaseUrl, publicEnv.supabaseKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await detached.auth.signInWithPassword({ email, password });
  return !error;
}
