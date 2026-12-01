import type { Metadata } from "next";
import { ActivityLog } from "@/components/admin/activity-log";
import { loadActivityPage } from "@/features/activity/service";
import { requireAdminPortal } from "@/lib/admin/access";

export const metadata: Metadata = {
  title: "Activity log",
};

export default async function ActivityPage() {
  await requireAdminPortal();
  const initial = await loadActivityPage({ query: "", category: "all", range: "all" }, 1);

  return <ActivityLog initial={initial} />;
}
