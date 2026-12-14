import { redirect } from "next/navigation";

export default async function MerchantSettingsIndexPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<never> {
  const { slug } = await params;
  redirect(`/${encodeURIComponent(slug)}/dashboard/settings/website`);
}
