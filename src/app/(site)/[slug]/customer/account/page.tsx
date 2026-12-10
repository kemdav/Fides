import type { Metadata } from "next";
import type { JSX } from "react";
import { notFound, redirect } from "next/navigation";
import { CustomerAccountView } from "@/components/customer/account/customer-account-view";
import { loadCustomerAccount } from "@/features/customer-account";
import { createClient } from "@/lib/supabase/server";
import { storefrontBookingLoginPath } from "@/lib/tenant/login-path";

export const metadata: Metadata = { title: "My Account" };

export default async function CustomerAccountPage({ params }: { params: Promise<{ slug: string }> }): Promise<JSX.Element> {
  const { slug } = await params;
  const result = await loadCustomerAccount(await createClient(), slug);
  if (!result.ok) {
    if (result.code === "UNAUTHENTICATED") redirect(storefrontBookingLoginPath(slug));
    notFound();
  }

  return <CustomerAccountView key={result.value.slug} account={result.value} />;
}
