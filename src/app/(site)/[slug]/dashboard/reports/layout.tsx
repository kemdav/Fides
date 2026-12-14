import type { ReactNode } from "react";
import { notFound, redirect } from "next/navigation";
import { MerchantSidebar } from "@/components/merchant/merchant-sidebar";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { getTenantBySlug } from "@/lib/supabase/queries";
import { createClient } from "@/lib/supabase/server";
import styles from "@/components/merchant/reports/reports.module.css";

export default async function ReportsLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ slug: string }>;
}): Promise<ReactNode> {
  const { slug } = await params;
  const tenant = await getTenantBySlug(slug);
  if (!tenant) notFound();

  const supabase = await createClient();
  const access = await resolveTenantAccess(supabase, tenant.id, { allowSuspended: true });
  if (access?.role !== "owner" && access?.role !== "admin") notFound();
  if (tenant.status === "suspended") redirect(`/${encodeURIComponent(tenant.slug)}/dashboard`);

  const [{ data: { user } }, { data: profile }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from("profiles").select("full_name").eq("id", access.userId).maybeSingle(),
  ]);
  const userEmail = user?.email ?? undefined;
  const userName = profile?.full_name?.trim() || userEmail?.split("@")[0] || undefined;

  return (
    <div className={`flex min-h-dvh flex-col bg-powder text-ink lg:h-dvh lg:flex-row lg:overflow-hidden ${styles.workspace}`}>
      <div className="contents print:hidden">
        <MerchantSidebar
          businessName={tenant.name}
          userName={userName}
          userEmail={userEmail}
          userRole={access.role}
          basePath={`/${encodeURIComponent(tenant.slug)}`}
        />
      </div>
      <div className={`min-w-0 flex-1 lg:h-dvh lg:overflow-y-auto ${styles.content}`}>{children}</div>
    </div>
  );
}
