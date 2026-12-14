// saves a signed-in visitor from typing what we already know
import "server-only";
import { createClient } from "@/lib/supabase/server";

export async function getSignedInContact(): Promise<{ customerName: string; customerEmail: string } | undefined> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return undefined;

  // never pre-fill a platform administrator's system email into a public storefront booking form
  const { data: adminRow } = await supabase
    .from("platform_admins")
    .select("user_id")
    .eq("user_id", user.id)
    .eq("active", true)
    .maybeSingle();
  if (adminRow) return undefined;

  const { data } = await supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle();
  return { customerName: data?.full_name ?? "", customerEmail: user.email ?? "" };
}
