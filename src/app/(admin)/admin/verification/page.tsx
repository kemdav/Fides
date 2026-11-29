import type { Metadata } from "next";
import { VerificationWorkspace } from "@/components/admin/verification-workspace";
import { loadReviewQueue } from "@/features/verification/service";
import { requireAdminPortal } from "@/lib/admin/access";

export const metadata: Metadata = {
  title: "Merchant verification",
};

export default async function VerificationPage({
  searchParams,
}: {
  searchParams: Promise<{ submission?: string }>;
}) {
  // checked here as well as in the layout: this page reads applicant data
  await requireAdminPortal();
  const [{ submission }, data] = await Promise.all([searchParams, loadReviewQueue()]);

  return <VerificationWorkspace data={data} initialSelectedId={submission} />;
}
