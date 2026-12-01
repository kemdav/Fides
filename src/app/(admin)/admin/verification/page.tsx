import type { Metadata } from "next";
import { VerificationWorkspace } from "@/components/admin/verification-workspace";
import { loadReviewWorkspace } from "@/features/verification/service";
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
  const { submission } = await searchParams;
  const data = await loadReviewWorkspace(submission);

  return <VerificationWorkspace key={submission ?? "queue"} data={data} />;
}
