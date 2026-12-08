import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BranchChooser } from "@/components/storefront/branch-chooser";
import { loadPublicBranches } from "@/features/branches/service";
import { canBookOnline } from "@/features/plans/limits";
import { getBookingBootstrapData } from "@/lib/booking/queries";
import { canViewStorefront, getStorefrontTenant } from "@/lib/storefront";
import { getSignedInContact } from "@/lib/booking/contact";
import { StorefrontServicePage } from "@/providers/storefront-service-page";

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
    true,
    branchId
  );

  if (!bootstrap) {
    notFound();
  }

  // the business reached its plan's monthly bookings. the database refuses online ones too
  const open = await canBookOnline(tenant.id);
  const signedIn = await getSignedInContact();

  return (
    <>
      {open ? null : (
        <p role="status" className="bg-warn-bg px-4 py-3 text-center text-sm font-semibold text-warn-fg">
          Online booking is paused for this month. Please contact the business to book.
        </p>
      )}
      <StorefrontServicePage bootstrap={bootstrap} signedIn={signedIn} />
    </>
  );
}
