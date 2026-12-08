import type { Metadata } from "next";
import type { ReactElement } from "react";
import { CustomerLoginView } from "@/components/customer";
import type { CustomerLoginStatus } from "@/components/customer";
import { notFound } from "next/navigation";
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

// preview auth states in development without submitting credentials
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
  // suspended workspaces keep their sign-in page so owners can reach billing
  if (!tenant || (tenant.status !== "active" && tenant.status !== "suspended")) notFound();

  return (
    <CustomerLoginView slug={tenant.slug} initialStatus={previewState(query.state)}
      preferCustomer={query.audience === "customer"}
      returnTo={typeof query.redirect === "string" ? query.redirect : undefined}
      message={typeof query.message === "string" ? query.message.slice(0, 300) : undefined} />
  );
}
