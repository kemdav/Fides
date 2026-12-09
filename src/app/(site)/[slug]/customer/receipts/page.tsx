import type { Metadata } from "next";
import type { JSX } from "react";
import { notFound, redirect } from "next/navigation";
import { CustomerReceipts } from "@/components/customer/customer-receipts-view";
import { readCustomerPortal, readReceiptSummary } from "@/features/customer-appointments/bookings";
import { getTenantBySlug } from "@/lib/supabase/queries";
import { createClient } from "@/lib/supabase/server";
import { storefrontBookingLoginPath } from "@/lib/tenant/login-path";

export const metadata: Metadata = { title: "Receipts" };

export default async function CustomerReceiptsPage({ params }: { params: Promise<{ slug: string }> }): Promise<JSX.Element> {
  const { slug } = await params;
  const tenant = await getTenantBySlug(slug);
  if (!tenant || tenant.status !== "active") notFound();

  const { data: { user } } = await (await createClient()).auth.getUser();
  const portal = user ? await readCustomerPortal(tenant.slug, user.id) : null;
  if (!user || !portal) redirect(storefrontBookingLoginPath(tenant.slug));
  const summary = await readReceiptSummary(tenant.slug, user.id);

  return <CustomerReceipts name={portal.name} bookings={portal.bookings} summary={summary} />;
}
