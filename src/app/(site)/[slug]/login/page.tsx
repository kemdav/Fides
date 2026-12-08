import type { Metadata } from "next";
import type { ReactElement } from "react";
import { CustomerLoginView } from "@/components/customer";
import type { CustomerLoginStatus } from "@/components/customer";
import { notFound } from "next/navigation";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { createClient } from "@/lib/supabase/server";
import { getTenantBySlug } from "@/lib/supabase/queries";
import { isStorefrontBookingPath, storefrontBookingReturnRedirect } from "@/lib/tenant/login-path";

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

  const rawRedirect = typeof query.redirect === "string" ? query.redirect : undefined;
  const preferCustomer = query.audience === "customer";
  const bookingReturnHref =
    preferCustomer && rawRedirect && isStorefrontBookingPath(rawRedirect, tenant.slug)
      ? storefrontBookingReturnRedirect(rawRedirect, tenant.slug)
      : undefined;

  let activeMerchantSession = false;
  if (preferCustomer) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const access = await resolveTenantAccess(supabase, tenant.id, { allowSuspended: true });
      activeMerchantSession = Boolean(access);
    }
  }

  return (
    <CustomerLoginView slug={tenant.slug} initialStatus={previewState(query.state)}
      preferCustomer={preferCustomer}
      returnTo={rawRedirect}
      bookingReturnHref={bookingReturnHref}
      activeMerchantSession={activeMerchantSession}
      message={typeof query.message === "string" ? query.message.slice(0, 300) : undefined} />
  );
}
