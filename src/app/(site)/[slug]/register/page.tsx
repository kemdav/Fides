import type { Metadata } from "next";
import type { ReactElement } from "react";
import { notFound } from "next/navigation";
import { getStorefrontTenant } from "@/lib/storefront";
import { isSitePublic } from "@/lib/storefront/visibility";
import { CustomerRegisterView } from "@/components/customer";

export const metadata: Metadata = {
  title: "Create your account",
  robots: { index: false, follow: false },
};

type CustomerRegisterPageProps = {
  params: Promise<{ slug: string }>;
};

export default async function CustomerRegisterPage({
  params,
}: CustomerRegisterPageProps): Promise<ReactElement | null> {
  const { slug } = await params;
  const tenant = await getStorefrontTenant(slug);
  if (!tenant || tenant.status !== "active") notFound();
  if (!isSitePublic(tenant.status, tenant.isPublished)) return null;

  return <CustomerRegisterView slug={slug} />;
}
