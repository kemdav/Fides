import { notFound } from "next/navigation";
import type { JSX } from "react";
import { CustomerOverview } from "@/components/customer/customer-overview";
import { tenantSlugSchema } from "@/lib/validations/booking";

export default async function CustomerDashboardPage({ params }: {
  params: Promise<{ slug: string }>;
}): Promise<JSX.Element> {
  const { slug } = await params;
  const parsed = tenantSlugSchema.safeParse(slug);
  if (!parsed.success) notFound();

  return <CustomerOverview />;
}
