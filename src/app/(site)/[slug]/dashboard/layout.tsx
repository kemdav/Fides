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

  return (
    <SuspendedGate slug={slug} businessName={tenant.name} isOwner={membership.role === "owner"}>
      {children}
    </SuspendedGate>
  );
}
