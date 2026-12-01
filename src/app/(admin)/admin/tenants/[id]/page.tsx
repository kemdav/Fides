import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { TenantDetailScreen } from "@/components/admin/tenant-detail";
import { loadTenant } from "@/features/tenants/service";
import { requireAdminPortal } from "@/lib/admin/access";

export const metadata: Metadata = {
  title: "Tenant details",
};

export default async function TenantDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPortal();
  const id = z.uuid().safeParse((await params).id);
  const data = id.success ? await loadTenant(id.data) : null;
  if (!data) notFound();

  return <TenantDetailScreen tenant={data.tenant} plans={data.plans} now={data.now} />;
}
