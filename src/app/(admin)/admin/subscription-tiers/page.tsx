import type { Metadata } from "next";
import { TiersScreen } from "@/components/admin/tiers-screen";
import { loadPlans } from "@/features/plans/service";
import { requireAdminPortal } from "@/lib/admin/access";

export const metadata: Metadata = {
  title: "Subscription tiers",
};

export default async function SubscriptionTiersPage() {
  await requireAdminPortal();
  return <TiersScreen data={await loadPlans()} />;
}
