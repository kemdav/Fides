import type { Metadata } from "next";
import type { JSX } from "react";
import { notFound, redirect } from "next/navigation";
import { CustomerReceipts } from "@/components/customer/customer-receipts-view";
import { readCustomerPortal } from "@/features/customer-appointments/bookings";
import { getTenantBySlug } from "@/lib/supabase/queries";
import { createClient } from "@/lib/supabase/server";
import { storefrontBookingLoginPath } from "@/lib/tenant/login-path";

export const metadata: Metadata = { title: "Receipts" };

export default async function CustomerReceiptsPage({ params, searchParams }: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ booking?: string | string[] }>;
}): Promise<JSX.Element> {
  const { slug } = await params;
  const { booking } = await searchParams;
  const tenant = await getTenantBySlug(slug);
  if (!tenant || tenant.status !== "active") notFound();

  const { data: { user } } = await (await createClient()).auth.getUser();
  const portal = user ? await readCustomerPortal(tenant.slug, user.id) : null;
  if (!user || !portal) redirect(storefrontBookingLoginPath(tenant.slug));

  return <CustomerReceipts name={portal.name} bookings={portal.bookings} openBookingId={typeof booking === "string" ? booking : undefined} />;
}
