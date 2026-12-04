import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { JSX } from "react";
import { CustomerAppointmentsView } from "@/components/customer/appointments/customer-appointments-view";
import { getManilaTodayKey } from "@/lib/date-utils";

export const metadata: Metadata = {
  title: "My Appointments",
  robots: { index: false, follow: false },
};

export default async function CustomerAppointmentsPage({ params, searchParams }: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ state?: string | string[] }>;
}): Promise<JSX.Element> {
  const [{ slug }, { state }] = await Promise.all([params, searchParams]);
  if (slug !== "bella-vita") notFound();

  return <CustomerAppointmentsView today={getManilaTodayKey()} initialError={state === "error"} />;
}
