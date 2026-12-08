import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { hasRecoveryPass } from "./recovery-pass";
import type { AdminIdentity } from "./identity";

/** The signed-in platform administrator, or null. Checked against the database, once per request. */
export const getAdmin = cache(async (): Promise<AdminIdentity | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  // an account with two-step verification is not signed in until the code has been entered
  const { data: assurance } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  // a sign-in made with a recovery code has no authenticator level, and carries a signed pass instead
  if (assurance && assurance.nextLevel === "aal2" && assurance.currentLevel !== "aal2" && !(await hasRecoveryPass(supabase, user.id))) return null;

  const { data } = await supabase
    .from("platform_admins")
    .select("display_name")
    .eq("user_id", user.id)
    .eq("active", true)
    .maybeSingle();

  return data ? { id: user.id, email: user.email ?? "", displayName: data.display_name } : null;
});

/** Admin pages: signed-in platform admin required, otherwise back to the admin login. */
export async function requireAdminPortal(): Promise<AdminIdentity> {
  const admin = await getAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}

/** Admin server actions: refuse to run for anyone who is not an active platform admin. */
export async function assertAdminAction(): Promise<AdminIdentity> {
  const admin = await getAdmin();
  if (!admin) throw new Error("Your admin session has expired. Please log in again.");
  return admin;
}
