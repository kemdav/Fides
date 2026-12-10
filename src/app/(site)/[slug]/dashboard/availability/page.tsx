import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { AvailabilityView } from "@/components/merchant/availability/availability-view";
import { availabilityParamsSchema, canEditAvailability, loadAvailabilityMetrics, loadManagement, loadSchedule, resolveScheduleWeek, scheduleFilterSchema } from "@/features/availability";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { canManageBookings, workspaceRoleFromLabel } from "@/lib/merchant/workspace-roles";
import { getTenantBySlug } from "@/lib/supabase/queries";
import { createClient } from "@/lib/supabase/server";
import { tenantLoginPath } from "@/lib/tenant/login-path";

export const metadata: Metadata = { title: "Availability & Resources" };

export default async function AvailabilityPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ week?: string | string[]; staff?: string | string[] }>;
}): Promise<React.JSX.Element> {
  const parsed = availabilityParamsSchema.safeParse(await params);
  if (!parsed.success) notFound();
  const { slug } = parsed.data;
  const basePath = `/${encodeURIComponent(slug)}`;
  const filter = scheduleFilterSchema.parse(await searchParams);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    const query = new URLSearchParams();
    if (filter.week) query.set("week", filter.week);
    if (filter.staff) query.set("staff", filter.staff);
    const suffix = query.size ? `?${query}` : "";
    redirect(tenantLoginPath(slug, `${basePath}/dashboard/availability${suffix}`));
  }

  const tenant = await getTenantBySlug(slug);
  if (!tenant) notFound();
  const access = await resolveTenantAccess(supabase, tenant.id, { allowSuspended: true });
  const role = workspaceRoleFromLabel(access?.role);
  if (!access || !canManageBookings(role)) notFound();
  if (tenant.status === "suspended") redirect(`${basePath}/dashboard`);

  const scheduleWeek = resolveScheduleWeek(filter);
  const [metrics, schedule, management] = await Promise.all([
    loadAvailabilityMetrics(supabase, access, tenant),
    loadSchedule(supabase, access, scheduleWeek, tenant, filter.staff),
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
      scheduleStaff={filter.staff}
      management={management}
      canEdit={canEditAvailability(access)}
    />
  );
}
