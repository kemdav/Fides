import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { BusinessVerificationView } from "@/components/merchant/verification/business-verification-view";
import { loadVerificationWorkspace } from "@/features/business-verification/service";
import { createClient } from "@/lib/supabase/server";
import { tenantLoginPath } from "@/lib/tenant/login-path";

export const metadata: Metadata = {
  title: "Business Verification · Merchant Workspace",
  description: "Upload compliance documents and unlock regulated capabilities.",
};

export default async function BusinessVerificationPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(tenantLoginPath(slug, `/${slug}/dashboard/settings/verification`));

  const workspace = await loadVerificationWorkspace(supabase, slug);
  if (!workspace) notFound();

  return <BusinessVerificationView {...workspace} basePath={`/${slug}`} />;
}
