import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getBookingBootstrapData } from "@/lib/booking/queries";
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
  const bootstrap = await getBookingBootstrapData(slug, query.service);

  if (!bootstrap) {
    notFound();
  }

  return <StorefrontServicePage bootstrap={bootstrap} />;
}
