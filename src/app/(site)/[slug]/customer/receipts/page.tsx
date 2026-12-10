import type { Metadata } from "next";
import type { JSX } from "react";
import { notFound, redirect } from "next/navigation";
import { CustomerReceipts } from "@/components/customer/customer-receipts-view";
import { loadReceiptsPage, requireCustomerAccess } from "@/features/customer-receipts";
import { receiptOpenSchema } from "@/features/customer-receipts/schema";
import { customerReceiptsPath, tenantLoginPath } from "@/lib/tenant/login-path";

export const metadata: Metadata = { title: "Receipts", robots: { index: false, follow: false } };

export default async function CustomerReceiptsPage({ params, searchParams }: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<JSX.Element> {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const access = await requireCustomerAccess(slug);
  if (!access.ok) {
    if (access.code === "NOT_FOUND") notFound();
    redirect(`${tenantLoginPath(slug, customerReceiptsPath(slug))}&audience=customer`);
  }
  const page = await loadReceiptsPage(access.value);
  if (!page.ok) throw new Error(page.error);

  return <CustomerReceipts name={page.value.customerName} receipts={page.value.receipts} summary={page.value.summary}
    open={receiptOpenSchema.parse({ payment: query.payment, booking: query.booking })} />;
}
