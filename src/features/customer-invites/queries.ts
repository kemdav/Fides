import "server-only";
import { createClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env";

/** checks a password on a throwaway client, so nobody is signed in on this device */
export async function readAccountByPassword(email: string, password: string): Promise<string | null> {
  const { auth } = createClient(publicEnv.supabaseUrl, publicEnv.supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await auth.signInWithPassword({ email, password });
  if (error || !data.user) return null;
  await auth.signOut({ scope: "local" });
  return data.user.id;
}
