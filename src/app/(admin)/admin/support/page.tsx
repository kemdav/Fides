import type { Metadata } from "next";
import { SupportScreen } from "@/components/admin/support-screen";
import { loadSupportPage } from "@/features/support/service";
import { requireAdminPortal } from "@/lib/admin/access";

export const metadata: Metadata = {
  title: "Support",
};

export default async function SupportPage() {
  await requireAdminPortal();
  const initial = await loadSupportPage({ query: "", status: "new", page: 1 });
  return <SupportScreen initial={initial} />;
}
