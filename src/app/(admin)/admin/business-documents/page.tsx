import type { Metadata } from "next";
import { BusinessDocumentsScreen } from "@/components/admin/business-documents-screen";
import { loadReviewItems } from "@/features/business-verification/service";
import { requireAdminPortal } from "@/lib/admin/access";

export const metadata: Metadata = {
  title: "Business documents",
};

export default async function BusinessDocumentsPage() {
  await requireAdminPortal();
  return <BusinessDocumentsScreen items={await loadReviewItems()} />;
}
