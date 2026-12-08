import type { JSX } from "react";
import { redirect } from "next/navigation";
import { CustomerPlaceholder } from "@/components/customer/customer-placeholder";

export default async function CustomerBookingsPage({ params }: { params: Promise<{ slug: string }> }): Promise<JSX.Element> {
  const { slug } = await params;
  if (slug === "bella-vita") redirect(`/${slug}/customer/appointments`);

  return <CustomerPlaceholder section="bookings" />;
}
