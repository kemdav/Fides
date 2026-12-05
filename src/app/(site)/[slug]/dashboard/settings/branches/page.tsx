import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { BranchesView } from "@/components/merchant/branches/branches-view";
import { loadBranchWorkspace } from "@/features/branches/service";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Branches · Merchant workspace",
  description: "Create and manage your business locations.",
};

export default async function BranchesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?redirect=/${slug}/dashboard/settings/branches`);

  const workspace = await loadBranchWorkspace(supabase, slug);
  if (!workspace) notFound();
  if (!workspace.allowance.multipleAllowed && workspace.branches.length < 2) redirect(`/${slug}/dashboard`);

  return <BranchesView {...workspace} basePath={`/${slug}`} />;
}
