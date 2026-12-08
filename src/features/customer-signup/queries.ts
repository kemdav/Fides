// supabase calls for customer sign-up. the server has proved the email belongs to the person first
import "server-only";
import type { AdminClient } from "@/lib/supabase/admin";

function check(table: string, error: { code?: string } | null): void {
  if (error) throw new Error(`${table}: ${error.code ?? "failed"}`);
}

export async function readSignupBusiness(admin: AdminClient, slug: string): Promise<{ id: string; name: string } | null> {
  const { data, error } = await admin.from("tenants").select("id, name, status").eq("slug", slug).maybeSingle();
  check("tenants", error);
  return data && data.status === "active" ? { id: data.id, name: data.name } : null;
}

export async function createAccount(
  admin: AdminClient,
  input: { email: string; password: string; fullName: string },
): Promise<{ id: string } | "exists"> {
  const { data, error } = await admin.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
    user_metadata: { full_name: input.fullName },
    app_metadata: { role: "customer" },
  });
  if (error) {
    if (/already been registered|already exists/i.test(error.message)) return "exists";
    throw new Error(`auth: ${error.code ?? "failed"}`);
  }
  const profile = await admin
    .from("profiles")
    .upsert({ id: data.user.id, email: input.email, full_name: input.fullName, role: "customer" }, { onConflict: "id" });
  if (profile.error) {
    // an account without a profile could never sign in, so it is not left behind
    await admin.auth.admin.deleteUser(data.user.id);
    check("profiles", profile.error);
  }
  return { id: data.user.id };
}

/** gives the account its record at this business: the one booked with this email, or a new one */
export async function linkCustomer(
  admin: AdminClient,
  tenantId: string,
  profileId: string,
  input: { email: string; fullName: string },
): Promise<void> {
  const own = await admin.from("customers").select("id").eq("tenant_id", tenantId).eq("profile_id", profileId).maybeSingle();
  check("customers", own.error);
  if (own.data) return;

  // wildcard characters are escaped so an address only ever matches itself
  const pattern = input.email.replace(/[\\%_]/g, "\\$&");
  const guest = await admin
    .from("customers")
    .select("id")
    .eq("tenant_id", tenantId)
    .is("profile_id", null)
    .is("archived_at", null)
    .ilike("email", pattern)
    .order("created_at")
    .limit(1)
    .maybeSingle();
  check("customers", guest.error);

  const saved = guest.data
    ? await admin.from("customers").update({ profile_id: profileId }).eq("tenant_id", tenantId).eq("id", guest.data.id).is("profile_id", null)
    : await admin.from("customers").insert({ tenant_id: tenantId, profile_id: profileId, full_name: input.fullName, email: input.email });
  check("customers", saved.error);
}
