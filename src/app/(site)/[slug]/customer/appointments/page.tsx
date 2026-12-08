import { redirect } from "next/navigation";

/** the old address of My Bookings */
export default async function CustomerAppointmentsPage({ params }: { params: Promise<{ slug: string }> }): Promise<never> {
  const { slug } = await params;
  redirect(`/${encodeURIComponent(slug)}/customer/bookings`);
}
