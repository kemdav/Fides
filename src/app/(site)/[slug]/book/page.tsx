import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { canBookOnline } from "@/features/plans/limits";
import { getBookingBootstrapData } from "@/lib/booking/queries";
import { getStorefrontTenant } from "@/lib/storefront";
import { isSitePublic } from "@/lib/storefront/visibility";
import { StorefrontServicePage } from "@/providers/storefront-service-page";

export const metadata: Metadata = {
  title: "Book an appointment",
  robots: { index: false, follow: false },
};

type BookingPageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ service?: string | string[] }>;
};

export default async function BookingPage({
  params,
  searchParams,
}: BookingPageProps): Promise<React.JSX.Element> {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const tenant = await getStorefrontTenant(slug);
  if (!tenant || !isSitePublic(tenant.status, tenant.isPublished)) {
    notFound();
  }

  const bootstrap = await getBookingBootstrapData(slug, query.service);

  if (!bootstrap) {
    notFound();
  }

  // the business reached its plan's monthly bookings. the database refuses online ones too
  const open = await canBookOnline(tenant.id);

  return (
    <>
      {open ? null : (
        <p role="status" className="bg-warn-bg px-4 py-3 text-center text-sm font-semibold text-warn-fg">
          Online booking is paused for this month. Please contact the business to book.
        </p>
      )}
      <StorefrontServicePage bootstrap={bootstrap} />
    </>
  );
}
