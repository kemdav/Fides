import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BranchChooser } from "@/components/storefront/branch-chooser";
import { loadPublicBranches } from "@/features/branches/service";
import { canBookOnline } from "@/features/plans/limits";
import { getBookingBootstrapData } from "@/lib/booking/queries";
import { canViewStorefront, getStorefrontTenant } from "@/lib/storefront";
import { createClient } from "@/lib/supabase/server";
import { StorefrontServicePage, type BookingViewerInfo } from "@/providers/storefront-service-page";

export const metadata: Metadata = {
  title: "Book an appointment",
  robots: { index: false, follow: false },
};

type BookingPageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{
    service?: string | string[];
    package?: string | string[];
    resume?: string | string[];
    checkout?: string | string[];
    branch?: string | string[];
  }>;
};

export default async function BookingPage({
  params,
  searchParams,
}: BookingPageProps): Promise<React.JSX.Element | null> {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const tenant = await getStorefrontTenant(slug);
  if (!tenant || tenant.status !== "active") {
    notFound();
  }
  if (!(await canViewStorefront(tenant.id, tenant.status, tenant.isPublished, true))) {
    return null;
  }

  const branches = await loadPublicBranches(tenant.id);
  const requested = typeof query.branch === "string" ? query.branch : undefined;
  const chosen = branches.find((branch) => branch.id === requested);
  if (branches.length > 1 && !chosen) {
    return (
      <BranchChooser
        slug={slug}
        service={typeof query.service === "string" ? query.service : undefined}
        branches={branches}
      />
    );
  }

  const branchId = branches.length > 1 ? (chosen?.id ?? null) : null;
  const bootstrap = await getBookingBootstrapData(
    slug,
    query.service,
    query.package,
    branchId,
    true
  );

  if (!bootstrap) {
    notFound();
  }

  // the business reached its plan's monthly bookings. the database refuses online ones too
  const open = await canBookOnline(tenant.id);

  let viewer: BookingViewerInfo = { customer: null, hasMerchantSession: false };
  if (tenant) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const [{ data: membership }, { data: profile }, { data: customerRow }] = await Promise.all([
        supabase
          .from("tenant_memberships")
          .select("role")
          .eq("tenant_id", tenant.id)
          .eq("profile_id", user.id)
          .maybeSingle(),
        supabase
          .from("profiles")
          .select("full_name, email")
          .eq("id", user.id)
          .maybeSingle(),
        supabase
          .from("customers")
          .select("full_name, email, phone")
          .eq("tenant_id", tenant.id)
          .eq("profile_id", user.id)
          .is("archived_at", null)
          .maybeSingle(),
      ]);

      const isMerchant = Boolean(membership && membership.role !== "customer");
      if (isMerchant) {
        viewer = { customer: null, hasMerchantSession: true };
      } else {
        viewer = {
          hasMerchantSession: false,
          customer: {
            fullName: customerRow?.full_name ?? profile?.full_name ?? "",
            email: customerRow?.email ?? profile?.email ?? user.email ?? "",
            phone: customerRow?.phone ?? "",
          },
        };
      }
    }
  }

  return (
    <>
      {open ? null : (
        <p role="status" className="bg-warn-bg px-4 py-3 text-center text-sm font-semibold text-warn-fg">
          Online booking is paused for this month. Please contact the business to book.
        </p>
      )}
      <StorefrontServicePage
        bootstrap={bootstrap}
        viewer={viewer}
        resumeFromStorage={query.resume === "1"}
        openCheckout={query.checkout === "1"}
      />
    </>
  );
}
