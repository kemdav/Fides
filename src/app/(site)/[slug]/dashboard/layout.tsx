import type { SupabaseClient } from "@supabase/supabase-js";
import type { ReactNode } from "react";
import { SuspendedGate } from "@/components/merchant/suspended-gate";
import { getTenantBySlug } from "@/lib/supabase/queries";
import { createClient } from "@/lib/supabase/server";

export default async function DashboardLayout({ children, params }: { children: ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tenant = await getTenantBySlug(slug);
  if (tenant?.status !== "suspended") return children;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  // signed-out visitors fall through to each page's own redirect to login
  if (!user) return children;
  const { data: membership } = await supabase
    .from("tenant_memberships")
    .select("role")
    .eq("tenant_id", tenant.id)
    .eq("profile_id", user.id)
    .maybeSingle();
  if (!membership) return children;

  // a restriction the billing job applied, so the owner is told what to pay instead of who to call
  // the generated types predate this column
  const untyped: SupabaseClient = supabase;
  const { data: subscription } = await untyped
    .from("subscriptions")
    .select("billing_restricted_at")
    .eq("tenant_id", tenant.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const billingRestricted = Boolean(subscription?.billing_restricted_at);

  return (
    <SuspendedGate slug={slug} businessName={tenant.name} isOwner={membership.role === "owner"} billingRestricted={billingRestricted}>
      {children}
    </SuspendedGate>
  );
}
