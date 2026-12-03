import type { Metadata } from "next";
import { BillingScreen } from "@/components/admin/billing-screen";
import { loadBillingStats, loadInvoicePage, loadProofPage } from "@/features/billing/admin/service";
import { requireAdminPortal } from "@/lib/admin/access";

export const metadata: Metadata = {
  title: "Billing",
};

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireAdminPortal();
  const { tab } = await searchParams;
  const [stats, proofs, invoices] = await Promise.all([
    loadBillingStats(),
    loadProofPage({ query: "", status: "pending_verification", page: 1 }),
    loadInvoicePage({ query: "", status: "all", page: 1 }),
  ]);

  return <BillingScreen stats={stats} proofs={proofs} invoices={invoices} initialTab={tab === "invoices" ? "invoices" : "proofs"} />;
}
