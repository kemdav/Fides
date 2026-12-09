import "server-only";

import { getCatalogRows, findCatalogTenant, findCatalogProfile } from "./queries";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import type { AddonDTO, PackageBundledServiceDTO, PackageDTO, ServiceCategoryDTO, ServiceDTO, StaffOptionDTO } from "@/types/services";

type Db = SupabaseClient<Database>;

export async function getCatalogTenant(db: Db, slug: string): Promise<{ id: string; name: string; status: string } | null> {
  return findCatalogTenant(db, slug);
}

export async function getCatalogProfile(db: Db, userId: string): Promise<{ full_name: string | null } | null> {
  return findCatalogProfile(db, userId);
}

export async function getMerchantCatalog(db: Db, tenantId: string): Promise<{
  initialServices: ServiceDTO[];
  initialPackages: PackageDTO[];
  initialAddons: AddonDTO[];
  staff: StaffOptionDTO[];
  categories: ServiceCategoryDTO[];
}> {
  const { servicesResult, packagesResult, addonsResult, staffResult, categoriesResult } = await getCatalogRows(db, tenantId);
  // an unreadable catalog must not look like an empty one
  const failed = [servicesResult, packagesResult, addonsResult, staffResult, categoriesResult].find((result) => result.error);
  if (failed?.error) throw new Error(`The catalog could not be loaded (${failed.error.code}).`);
  const initialServices: ServiceDTO[] = (servicesResult.data || []).map((s) => {
    const cat = Array.isArray(s.service_categories)
      ? s.service_categories[0]
      : s.service_categories;

    const assignedStaff: StaffOptionDTO[] = (s.staff_service_skills || [])
      .map((skill) => {
        const sm = Array.isArray(skill.staff_members)
          ? skill.staff_members[0]
          : skill.staff_members;
        if (!sm) return null;
        return {
          id: sm.id,
          fullName: sm.full_name,
          title: sm.title,
          imageUrl: sm.image_url,
        };
      })
      .filter((sm): sm is StaffOptionDTO => sm !== null);

    return {
      id: s.id,
      tenantId: s.tenant_id,
      name: s.name,
      slug: s.slug,
      description: s.description,
      imageUrl: s.image_url,
      durationMinutes: s.duration_minutes,
      bufferMinutes: s.buffer_minutes,
      priceCents: s.price_cents,
      priceFormatted: `₱${(s.price_cents / 100).toLocaleString("en-PH", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`,
      active: s.active,
      featured: s.featured,
      isArchived: s.is_archived ?? false,
      categoryId: s.category_id,
      categoryName: cat?.name || null,
      assignedStaff,
      assignedStaffIds: assignedStaff.map((st) => st.id),
      createdAt: s.created_at,
      updatedAt: s.updated_at,
    };
  });

  const initialPackages: PackageDTO[] = (packagesResult.data || []).map((p) => {
    const bundledServices: PackageBundledServiceDTO[] = (p.package_items || [])
      .map((pi) => {
        const srv = Array.isArray(pi.services) ? pi.services[0] : pi.services;
        if (!srv) return null;
        return {
          id: srv.id,
          name: srv.name,
          priceCents: srv.price_cents,
          durationMinutes: srv.duration_minutes,
          quantity: pi.quantity || 1,
        };
      })
      .filter((b): b is PackageBundledServiceDTO => b !== null);

    return {
      id: p.id,
      tenantId: p.tenant_id,
      name: p.name,
      slug: p.slug,
      description: p.description,
      priceCents: p.price_cents,
      priceFormatted: `₱${(p.price_cents / 100).toLocaleString("en-PH", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`,
      durationMinutes: p.duration_minutes || 0,
      active: p.active,
      isArchived: p.is_archived ?? false,
      bundledServices,
      bundledServiceIds: bundledServices.map((b) => b.id),
      createdAt: p.created_at,
      updatedAt: p.updated_at,
    };
  });

  const initialAddons: AddonDTO[] = (addonsResult.data || []).map((a) => {
    const linkedIds = (a.service_addon_links || []).map((link) => link.service_id);
    return {
      id: a.id,
      tenantId: a.tenant_id,
      name: a.name,
      description: a.description,
      priceCents: a.price_cents,
      priceFormatted: `₱${(a.price_cents / 100).toLocaleString("en-PH", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`,
      durationMinutes: a.duration_minutes,
      active: a.active,
      isArchived: a.is_archived ?? false,
      linkedServiceIds: linkedIds,
      linkedServicesCount: linkedIds.length,
      createdAt: a.created_at,
      updatedAt: a.updated_at,
    };
  });

  const staffOptions: StaffOptionDTO[] = (staffResult.data || []).map((sm) => ({
    id: sm.id,
    fullName: sm.full_name,
    title: sm.title,
    imageUrl: sm.image_url,
  }));

  const categoryOptions: ServiceCategoryDTO[] = (categoriesResult.data || []).map(
    (c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      active: c.active,
    })
  );

  return { initialServices, initialPackages, initialAddons, staff: staffOptions, categories: categoryOptions };
}
