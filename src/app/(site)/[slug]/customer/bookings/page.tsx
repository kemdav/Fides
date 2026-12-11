import { redirect } from "next/navigation";

export default async function CustomerBookingsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<never> {
  const { slug } = await params;
  redirect(`/${encodeURIComponent(slug)}/customer/appointments`);
}
