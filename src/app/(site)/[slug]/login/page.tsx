import type { Metadata } from "next";
import type { ReactElement } from "react";
import Link from "next/link";
import { CustomerLoginView } from "@/components/customer";
import type { CustomerLoginStatus } from "@/components/customer";
import { notFound } from "next/navigation";
import { WorkspaceLoginForm } from "@/components/merchant/workspace-login-form";
import { getTenantBySlug } from "@/lib/supabase/queries";

export const metadata: Metadata = {
  title: "Workspace sign-in",
  robots: { index: false, follow: false },
};

const PREVIEW_STATES: readonly CustomerLoginStatus[] = [
  "default",
  "submitting",
  "field-error",
  "invalid-credentials",
  "unverified-email",
  "verification-sent",
  "rate-limited",
];

// ?state=<status> previews a card state while the page is front-end only (dev builds)
function previewState(value: string | string[] | undefined): CustomerLoginStatus | undefined {
  if (process.env.NODE_ENV === "production" || typeof value !== "string") return undefined;
  return PREVIEW_STATES.find((state) => state === value);
}

export default async function WorkspaceLoginPage({ params, searchParams }: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ redirect?: string | string[]; message?: string | string[]; audience?: string | string[]; state?: string | string[] }>;
}): Promise<ReactElement> {
  const { slug } = await params;
  const [tenant, query] = await Promise.all([getTenantBySlug(slug), searchParams]);
  if (tenant?.status !== "active") notFound();

  if (query.audience === "customer") {
    return <CustomerLoginView slug={tenant.slug} initialStatus={previewState(query.state)} />;
  }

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
        <Link href={`/${tenant.slug}/login?audience=customer`} className="inline-block text-sm font-semibold text-burnt-dark underline">
          Customer sign-in
        </Link>
      </section>
    </main>
  );
}
