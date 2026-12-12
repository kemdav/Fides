import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  BookableAddonDto,
  BookablePackageDto,
  BookingRulesDto,
} from "@/lib/booking/dtos";
import {
  getTenantBookingRules,
  loadActiveBookingCatalog,
} from "@/lib/booking/queries";
import type {
  AppointmentResourceOption,
  AppointmentServiceOption,
  AppointmentStaffOption,
} from "@/types/appointments";
import type { Database } from "@/types/database.types";

export async function getAppointmentBookingOptions(
  supabase: SupabaseClient<Database>,
  tenantId: string,
  branchId: string | null = null,
): Promise<{
  services: AppointmentServiceOption[];
  packages: BookablePackageDto[];
  addons: BookableAddonDto[];
  staff: AppointmentStaffOption[];
  resources: AppointmentResourceOption[];
  rules: BookingRulesDto;
}> {
  const [catalog, { data: staff }, { data: resources }, rules] = await Promise.all([
    loadActiveBookingCatalog(supabase, tenantId),
    supabase
      .from("staff_members")
      .select("id, full_name")
      .eq("tenant_id", tenantId)
      .eq("active", true)
      .match(branchId ? { branch_id: branchId } : {})
      .order("full_name"),
    supabase
      .from("resources")
      .select("id, name, service_resources(service_id)")
      .eq("tenant_id", tenantId)
      .eq("active", true)
      .match(branchId ? { branch_id: branchId } : {})
      .order("name"),
    getTenantBookingRules(supabase, tenantId),
  ]);

  return {
    services: catalog.services,
    packages: catalog.packages,
    addons: catalog.addons,
    staff: (staff ?? []).map((member) => ({ id: member.id, fullName: member.full_name })),
    resources: (resources ?? []).map((resource) => ({
      id: resource.id,
      name: resource.name,
      serviceIds: resource.service_resources.map((link) => link.service_id),
    })),
    rules,
  };
}
