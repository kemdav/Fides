import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { WorkspaceLoginForm } from "@/components/merchant/workspace-login-form";
import { getTenantBySlug } from "@/lib/supabase/queries";

export const metadata: Metadata = {
  title: "Workspace sign-in",
  robots: { index: false, follow: false },
};

export default async function WorkspaceLoginPage({ params, searchParams }: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ redirect?: string | string[]; message?: string | string[] }>;
}) {
  const { slug } = await params;
  const [tenant, query] = await Promise.all([getTenantBySlug(slug), searchParams]);
  if (tenant?.status !== "active") notFound();

  return (
    <main className="grid min-h-dvh place-items-center bg-powder px-4 py-8 text-ink">
      <section aria-labelledby="workspace-login-title" className="w-full max-w-md space-y-6 rounded-2xl border border-line bg-white p-6 shadow-lg sm:p-8">
        <header className="space-y-2">
          <p className="break-words text-sm font-semibold text-burnt-dark">{tenant.display_name?.trim() || tenant.name}</p>
          <h1 id="workspace-login-title" className="font-display text-3xl leading-tight sm:text-4xl">Sign in to your workspace</h1>
          <p className="text-sm text-muted">For staff, admins, and owners of this workspace.</p>
        </header>
        <WorkspaceLoginForm slug={tenant.slug}
          returnTo={typeof query.redirect === "string" ? query.redirect : undefined}
          message={typeof query.message === "string" ? query.message.slice(0, 300) : undefined} />
      </section>
    </main>
  );
}
