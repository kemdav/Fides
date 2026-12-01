import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { AvailabilityView } from "@/components/merchant/availability/availability-view";
import { availabilityParamsSchema, canEditAvailability, loadAvailabilityMetrics, loadManagement, loadSchedule, resolveScheduleWeek, scheduleFilterSchema } from "@/features/availability";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { canManageBookings, workspaceRoleFromLabel } from "@/lib/merchant/workspace-roles";
import { getTenantBySlug } from "@/lib/supabase/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Availability & resources" };

export default async function AvailabilityPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ week?: string | string[] }>;
}): Promise<React.JSX.Element> {
  const parsed = availabilityParamsSchema.safeParse(await params);
  if (!parsed.success) notFound();
  const { slug } = parsed.data;
  const basePath = `/${encodeURIComponent(slug)}`;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?${new URLSearchParams({ redirect: `${basePath}/dashboard/availability` })}`);

  const tenant = await getTenantBySlug(slug);
  if (!tenant) notFound();
  const access = await resolveTenantAccess(supabase, tenant.id);
  const role = workspaceRoleFromLabel(access?.role);
  if (!access || !canManageBookings(role)) notFound();

  const filter = scheduleFilterSchema.parse(await searchParams);
  const scheduleWeek = resolveScheduleWeek(filter);
  const [metrics, schedule, management] = await Promise.all([
    loadAvailabilityMetrics(supabase, access, tenant),
    loadSchedule(supabase, access, scheduleWeek, tenant),
    loadManagement(supabase, access),
  ]);
  const fullName: unknown = user.user_metadata.full_name;
  return (
    <AvailabilityView
      key={slug}
      basePath={basePath}
      slug={slug}
      businessName={tenant.display_name || tenant.name}
      userName={typeof fullName === "string" ? fullName : user.email?.split("@")[0]}
      userRole={role}
      metrics={metrics.ok ? metrics.value : null}
      scheduleWeek={scheduleWeek}
      schedule={schedule}
      management={management}
      canEdit={canEditAvailability(access)}
    />
  );
}
