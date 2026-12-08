import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { JSX } from "react";
import { z } from "zod";
import { ManageBooking } from "@/components/customer/manage-booking";
import { EmptyState } from "@/components/ui/empty-state";
import { readLinkedBooking } from "@/features/customer-appointments/bookings";
import { limitByClient, MINUTES } from "@/lib/rate-limit";
import { getStorefrontTenant } from "@/lib/storefront";
import { isSitePublic } from "@/lib/storefront/visibility";

// the address is a secret, so it is kept out of search results and referrer headers
export const metadata: Metadata = {
  title: "Your booking",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function ManageBookingPage({ params }: { params: Promise<{ slug: string; token: string }> }): Promise<JSX.Element> {
  const { slug, token } = await params;
  if (!z.uuid().safeParse(token).success) notFound();
  if (await limitByClient("booking-view", { limit: 30, windowMs: MINUTES }, slug)) {
    return <EmptyState title="Too many requests" description="Please wait a moment, then reload this page." />;
  }

  const [booking, tenant] = await Promise.all([readLinkedBooking(slug, token), getStorefrontTenant(slug)]);
  if (!booking || !tenant) notFound();
  return <ManageBooking booking={booking} token={token} siteOpen={isSitePublic(tenant.status, tenant.isPublished)} />;
}
