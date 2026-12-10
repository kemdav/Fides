import type { StorefrontReviewsData } from "@/features/reviews";
import type { ReviewDisplay } from "@/lib/validations/review-display";
import { readReviewDisplay } from "@/lib/validations/review-display";
import { readContactPageContent, type ContactPageContent } from "@/lib/validations/website-settings";
import "server-only";
import { getAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { computePackageDurationMinutes } from "@/lib/booking/pricing";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";

// ─── Types ──────────────────────────────────────────────────────────────────

export interface StorefrontTenant {
  id: string;
  name: string;
  slug: string;
  status: string;
  isPublished: boolean | null;
  logoUrl: string | null;
  logoInitials: string | null;
  brandColor: string | null;
  secondaryColor: string | null;
  accentColor: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  displayName: string | null;
  about: string | null;
  headline: string | null;
  supportingMessage: string | null;
  coverPhotoUrl: string | null;
  homepageAboutPhotoUrl: string | null;
  contactPage: ContactPageContent;
  hoursMonFri: string | null;
  hoursSat: string | null;
  hoursSun: string | null;
  showOpeningHours: boolean;
  showFeaturedServices: boolean;
  aiConciergeEnabled: boolean;
  reviewDisplay: ReviewDisplay;
  showContactDetails: boolean;
  instagram: string | null;
  tagline: string | null;
  businessCategory: string;
  typography: string;
  pageTitle: string | null;
  metaDescription: string | null;
  allowIndexing: boolean;
  socialTitle: string | null;
  socialDescription: string | null;
  socialImageUrl: string | null;
}

export interface StorefrontServiceCategory {
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
}

export interface StorefrontService {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  durationMinutes: number;
  priceCents: number;
  imageUrl: string | null;
  featured: boolean;
  categoryId: string | null;
  categoryName: string | null;
  categorySlug: string | null;
}

export interface StorefrontPackageItem {
  serviceId: string;
  serviceName: string;
  durationMinutes: number;
  bufferMinutes: number;
  priceCents: number;
  quantity: number;
}

export interface StorefrontPackage {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  priceCents: number;
  durationMinutes: number;
  bundledServices: StorefrontPackageItem[];
  bundledServiceIds: string[];
}

export interface StorefrontAddon {
  id: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  priceCents: number;
  linkedServiceIds: string[];
}

export interface StorefrontStaff {
  id: string;
  fullName: string;
  title: string | null;
  bio: string | null;
  imageUrl: string | null;
}

export interface StorefrontBranch {
  id: string;
  name: string;
  isDefault: boolean;
}

export interface StorefrontHomeData {
  tenant: StorefrontTenant;
  featuredServices: StorefrontService[];
  staff: StorefrontStaff[];
  reviews: StorefrontReviewsData;
}

export interface StorefrontServicesData {
  tenant: StorefrontTenant;
  services: StorefrontService[];
  packages: StorefrontPackage[];
  addons: StorefrontAddon[];
  categories: StorefrontServiceCategory[];
}

export interface CustomerServicesData {
  tenant: StorefrontTenant;
  services: StorefrontService[];
  categories: StorefrontServiceCategory[];
  packages: StorefrontPackage[];
  addOns: StorefrontAddon[];
  staff: StorefrontStaff[];
  branches: StorefrontBranch[];
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function getClient(): Promise<SupabaseClient<Database>> | SupabaseClient<Database> {
  const admin = getAdminClient();
  if (admin) return admin;
  return createClient();
}

// ─── Tenant Query ───────────────────────────────────────────────────────────

export async function getStorefrontTenant(
  slug: string
): Promise<StorefrontTenant | null> {
  if (!slug) return null;

  const supabase = await getClient();

  const { data, error } = await supabase
    .from("tenants")
    .select(`
      id,
      name,
      slug,
      status,
      logo_url,
      brand_color,
      secondary_color,
      accent_color,
      address,
      phone,
      tenant_settings (
        is_published,
        logo_initials,
        dominant_color,
        secondary_color,
        accent_color,
        display_name,
        about,
        headline,
        supporting_message,
        cover_photo_url,
        homepage_about_photo_url,
        contact_page,
        business_email,
        phone_number,
        street_address,
        city_province,
        postal_code,
        hours_mon_fri,
        hours_sat,
        hours_sun,
        show_opening_hours,
        show_featured_services,
        ai_concierge_enabled,
        review_display,
        show_contact_details,
        instagram,
        tagline,
        business_category,
        typography,
        page_title,
        meta_description,
        allow_indexing,
        social_title,
        social_description,
        social_image_url
      )
    `)
    .eq("slug", slug.toLowerCase().trim())
    .maybeSingle();

  if (error || !data) return null;

  const settings = Array.isArray(data.tenant_settings)
    ? data.tenant_settings[0]
    : data.tenant_settings;

  const fullAddress =
    [
      settings?.street_address,
      settings?.city_province,
      settings?.postal_code,
    ]
      .filter(Boolean)
      .join(", ") ||
    data.address ||
    null;

  return {
    id: data.id,
    name: data.name,
    slug: data.slug,
    status: data.status,
    isPublished: settings?.is_published ?? null,
    logoUrl: data.logo_url ?? null,
    logoInitials: settings?.logo_initials ?? null,
    brandColor: data.brand_color ?? settings?.dominant_color ?? null,
    secondaryColor: data.secondary_color ?? settings?.secondary_color ?? null,
    accentColor: data.accent_color ?? settings?.accent_color ?? null,
    address: fullAddress,
    phone: settings?.phone_number || data.phone || null,
    email: settings?.business_email || null,
    displayName: settings?.display_name ?? null,
    about: settings?.about ?? null,
    headline: settings?.headline ?? null,
    supportingMessage: settings?.supporting_message ?? null,
    coverPhotoUrl: settings?.cover_photo_url ?? null,
    homepageAboutPhotoUrl: settings?.homepage_about_photo_url ?? null,
    contactPage: readContactPageContent(settings?.contact_page),
    hoursMonFri: settings?.hours_mon_fri ?? null,
    hoursSat: settings?.hours_sat ?? null,
    hoursSun: settings?.hours_sun ?? null,
    showOpeningHours: settings?.show_opening_hours ?? true,
    showFeaturedServices: settings?.show_featured_services ?? true,
    aiConciergeEnabled: settings?.ai_concierge_enabled ?? true,
    reviewDisplay: readReviewDisplay(settings?.review_display),
    showContactDetails: settings?.show_contact_details ?? true,
    instagram: settings?.instagram ?? null,
    tagline: settings?.tagline ?? null,
    businessCategory: settings?.business_category ?? "general",
    typography: settings?.typography ?? "Ovo + Mulish",
    pageTitle: settings?.page_title ?? null,
    metaDescription: settings?.meta_description ?? null,
    allowIndexing: settings?.allow_indexing ?? true,
    socialTitle: settings?.social_title ?? null,
    socialDescription: settings?.social_description ?? null,
    socialImageUrl: settings?.social_image_url ?? null,
  };
}

// ─── Services Query ─────────────────────────────────────────────────────────

export async function getStorefrontServices(
  tenantId: string
): Promise<StorefrontService[]> {
  if (!tenantId) return [];

  const supabase = await getClient();

  const { data, error } = await supabase
    .from("services")
    .select(`
      id,
      name,
      slug,
      description,
      duration_minutes,
      price_cents,
      image_url,
      featured,
      category_id,
      service_categories (
        name,
        slug,
        active
      )
    `)
    .eq("tenant_id", tenantId)
    .eq("active", true)
    .eq("is_archived", false)
    .order("created_at", { ascending: true });

  if (error || !data) return [];

  return data.map((item) => {
    const category = Array.isArray(item.service_categories)
      ? item.service_categories[0]
      : item.service_categories;
    return {
      id: item.id,
      name: item.name,
      slug: item.slug,
      description: item.description,
      durationMinutes: item.duration_minutes,
      priceCents: item.price_cents,
      imageUrl: item.image_url,
      featured: item.featured,
      categoryId: category?.active ? item.category_id : null,
      categoryName: category?.active ? category.name : null,
      categorySlug: category?.active ? category.slug : null,
    };
  });
}

// ─── Packages Query ─────────────────────────────────────────────────────────

export async function getStorefrontPackages(
  tenantId: string
): Promise<StorefrontPackage[]> {
  if (!tenantId) return [];

  const supabase = await getClient();

  const { data, error } = await supabase
    .from("packages")
    .select(`
      id,
      name,
      slug,
      description,
      price_cents,
      duration_minutes,
      package_items (
        quantity,
        services (
          id,
          name,
          duration_minutes,
          buffer_minutes,
          price_cents,
          active,
          is_archived
        )
      )
    `)
    .eq("tenant_id", tenantId)
    .eq("active", true)
    .eq("is_archived", false)
    .order("created_at", { ascending: true });

  if (error || !data) return [];

  const packages: StorefrontPackage[] = [];
  for (const pkg of data) {
    const bundledServices: StorefrontPackageItem[] = [];
    for (const item of pkg.package_items ?? []) {
      const svc = Array.isArray(item.services) ? item.services[0] : item.services;
      if (!svc || !svc.active || svc.is_archived) continue;
      bundledServices.push({
        serviceId: svc.id,
        serviceName: svc.name,
        durationMinutes: svc.duration_minutes,
        bufferMinutes: svc.buffer_minutes ?? 0,
        priceCents: svc.price_cents,
        quantity: item.quantity ?? 1,
      });
    }

    if (bundledServices.length === 0) continue;

    packages.push({
      id: pkg.id,
      name: pkg.name,
      slug: pkg.slug,
      description: pkg.description,
      priceCents: Math.max(0, pkg.price_cents),
      durationMinutes: computePackageDurationMinutes(
        pkg.duration_minutes,
        bundledServices
      ),
      bundledServices,
      bundledServiceIds: Array.from(
        new Set(bundledServices.map((item) => item.serviceId))
      ),
    });
  }

  return packages;
}

// ─── Add-ons Query ──────────────────────────────────────────────────────────

export async function getStorefrontAddons(
  tenantId: string
): Promise<StorefrontAddon[]> {
  if (!tenantId) return [];

  const supabase = await getClient();

  const { data, error } = await supabase
    .from("service_addons")
    .select(`
      id,
      name,
      description,
      duration_minutes,
      price_cents,
      service_addon_links (
        service_id
      )
    `)
    .eq("tenant_id", tenantId)
    .eq("active", true)
    .eq("is_archived", false)
    .order("created_at", { ascending: true });

  if (error || !data) return [];

  return data.map((addon) => ({
    id: addon.id,
    name: addon.name,
    description: addon.description,
    durationMinutes: Math.max(0, addon.duration_minutes),
    priceCents: Math.max(0, addon.price_cents),
    linkedServiceIds: Array.from(
      new Set((addon.service_addon_links ?? []).map((link) => link.service_id))
    ),
  }));
}

// ─── Categories Query ───────────────────────────────────────────────────────

export async function getStorefrontCategories(
  tenantId: string
): Promise<StorefrontServiceCategory[]> {
  if (!tenantId) return [];

  const supabase = await getClient();

  const { data, error } = await supabase
    .from("service_categories")
    .select("id, name, slug, sort_order")
    .eq("tenant_id", tenantId)
    .eq("active", true)
    .order("sort_order", { ascending: true })
    .order("id");

  if (error || !data) return [];

  return data.map((cat) => ({
    id: cat.id,
    name: cat.name,
    slug: cat.slug,
    sortOrder: cat.sort_order,
  }));
}

// ─── Staff Query ────────────────────────────────────────────────────────────

export async function getStorefrontStaff(
  tenantId: string
): Promise<StorefrontStaff[]> {
  if (!tenantId) return [];

  const supabase = await getClient();

  const { data, error } = await supabase
    .from("staff_members")
    .select("id, full_name, title, bio, image_url")
    .eq("tenant_id", tenantId)
    .eq("active", true)
    .order("sort_order", { ascending: true });

  if (error || !data) return [];

  return data.map((member) => ({
    id: member.id,
    fullName: member.full_name,
    title: member.title,
    bio: member.bio,
    imageUrl: member.image_url,
  }));
}

// ─── Branches Query ─────────────────────────────────────────────────────────

export async function getStorefrontBranches(
  tenantId: string
): Promise<StorefrontBranch[]> {
  if (!tenantId) return [];

  const supabase = await getClient();

  const { data, error } = await supabase
    .from("branches")
    .select("id, name, is_default")
    .eq("tenant_id", tenantId)
    .eq("active", true)
    .order("is_default", { ascending: false })
    .order("name", { ascending: true });

  if (error || !data) return [];

  return data.map((branch) => ({
    id: branch.id,
    name: branch.name,
    isDefault: branch.is_default,
  }));
}
