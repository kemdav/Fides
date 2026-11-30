import { redirect } from "next/navigation";
import { demoWorkspaceSlug } from "@/components/merchant/inquiries/inquiry-fixtures";

export default async function DashboardInquiriesRedirect({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<never> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    for (const entry of Array.isArray(value) ? value : [value]) {
      if (entry !== undefined) query.append(key, entry);
    }
  }
  const search = query.toString();
  redirect(`/${demoWorkspaceSlug}/dashboard/inquiries${search ? `?${search}` : ""}`);
}
