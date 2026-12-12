import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { AppointmentsView } from "@/components/merchant/appointments/appointments-view";
import { appointmentAllowance } from "@/features/plans/limits";
import { selectedBranchId } from "@/features/branches/service";
import { loadAppointmentCounts, loadAppointmentPage, resolveScope } from "@/features/appointments/service";
import { createClient } from "@/lib/supabase/server";
import { getAppointmentBookingOptions } from "@/lib/merchant/appointment-booking-options";
import { tenantLoginPath } from "@/lib/tenant/login-path";
import { workspaceRole, workspaceRoleFromLabel } from "@/lib/merchant/workspace-roles";

interface MerchantAppointmentsPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ staff?: string | string[] }>;
}

export async function generateMetadata({
  params,
}: MerchantAppointmentsPageProps): Promise<Metadata> {
  const { slug } = await params;
  const supabase = await createClient();
  const { data: tenant } = await supabase
    .from("tenants")
    .select("name")
    .eq("slug", slug)
    .maybeSingle();
  return {
    title: tenant?.name?.trim()
      ? `${tenant.name.trim()} Appointments`
      : "Merchant Appointments",
    description: "Manage bookings, approvals, and appointment outcomes.",
  };
}

export default async function MerchantAppointmentsPage({
  params,
  searchParams,
}: MerchantAppointmentsPageProps) {
  const { slug } = await params;
  const { staff } = await searchParams;
  const requestedStaffId =
    typeof staff === "string" &&
    /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(staff)
      ? staff
      : undefined;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(tenantLoginPath(slug, `/${slug}/dashboard/appointments${requestedStaffId ? `?staff=${requestedStaffId}` : ""}`));
  }

  const { data: tenant } = await supabase
    .from("tenants")
    .select("id, name")
    .eq("slug", slug)
    .single();

  if (!tenant) {
    notFound();
  }

  // Verify membership in tenant_memberships or platform admin
  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role, tenant_id")
    .eq("id", user.id)
    .maybeSingle();

  const { data: membership } = await supabase
    .from("tenant_memberships")
    .select("role")
    .eq("tenant_id", tenant.id)
    .eq("profile_id", user.id)
    .maybeSingle();

  // customers also have a membership row, but the workspace is not theirs
  const userRole = workspaceRole(membership?.role) ??
    (profile?.tenant_id === tenant.id ? workspaceRoleFromLabel(profile.role) : undefined);

  if (!userRole) {
    notFound();
  }
  const formattedRole =
    userRole === "owner"
      ? "Business owner"
      : userRole.charAt(0).toUpperCase() + userRole.slice(1);

  const viewer = { tenantId: tenant.id, userId: user.id, role: userRole };
  const scope = await resolveScope(supabase, viewer, requestedStaffId ?? null);
  const [initialPage, counts, { services: serviceOptions, packages: packageOptions, addons: addonOptions, staff: staffOptions, resources: resourceOptions, rules: bookingRules }, allowance] = await Promise.all([
    loadAppointmentPage(supabase, viewer, scope, { query: "", status: "All", when: "upcoming", page: 1 }),
    loadAppointmentCounts(supabase, viewer, scope),
    selectedBranchId(tenant.id, user.id).then((branchId) => getAppointmentBookingOptions(supabase, tenant.id, branchId)),
    appointmentAllowance(tenant.id),
  ]);

  return (
    <AppointmentsView
      key={scope?.staffId ?? "all"}
      staffId={scope?.staffId ?? null}
      allowance={allowance}
      businessName={tenant.name}
      userName={
        profile?.full_name?.trim() || user.email?.split("@")[0] || "Merchant"
      }
      userEmail={user.email ?? "Merchant staff"}
      userRole={formattedRole}
      tenantId={tenant.id}
      basePath={`/${slug}`}
      todayCount={counts.today}
      awaitingCount={counts.awaiting}
      checkedInCount={counts.checkedIn}
      completedTodayCount={counts.completedToday}
      initialPage={initialPage}
      services={serviceOptions}
      packages={packageOptions}
      addons={addonOptions}
      staff={staffOptions}
      resources={resourceOptions}
      bookingRules={bookingRules}
      focusedStaffName={
        userRole !== "staff" && scope?.staffId
          ? (scope.staffName ?? "Selected staff member")
          : undefined
      }
    />
  );
}
