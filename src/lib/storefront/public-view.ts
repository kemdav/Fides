import type { StorefrontTenant } from "./queries.ts";

/**
 * what the public storefront APIs may return about a business. contact details and opening hours only when the
 * owner shows them on the website, and nothing about publishing state.
 */
export type PublicStorefrontTenant = Omit<StorefrontTenant, "status" | "isPublished">;

export function publicStorefrontTenant(tenant: StorefrontTenant): PublicStorefrontTenant {
  const { status, isPublished, ...rest } = tenant;
  void status;
  void isPublished;
  return {
    ...rest,
    ...(tenant.showContactDetails ? {} : { address: null, phone: null, email: null }),
    ...(tenant.showOpeningHours ? {} : { hoursMonFri: null, hoursSat: null, hoursSun: null }),
  };
}

/** the published website settings row, as read for the public settings API */
export type WebsiteSettingsRow = {
  typography: string | null;
  headline: string | null;
  supporting_message: string | null;
  cover_photo_url: string | null;
  show_featured_services: boolean | null;
  show_contact_details: boolean | null;
  business_category: string | null;
  about: string | null;
  business_email: string | null;
  phone_number: string | null;
  instagram: string | null;
  street_address: string | null;
  city_province: string | null;
  postal_code: string | null;
  hours_mon_fri: string | null;
  hours_sat: string | null;
  hours_sun: string | null;
  show_opening_hours: boolean | null;
  custom_domain: string | null;
  custom_domain_status: string | null;
  page_title: string | null;
  meta_description: string | null;
  allow_indexing: boolean | null;
  social_title: string | null;
  social_description: string | null;
  social_image_url: string | null;
};

/** the columns `publicWebsiteSettings` reads, for the select */
export const WEBSITE_SETTINGS_COLUMNS =
  "is_published, typography, headline, supporting_message, cover_photo_url, show_featured_services, show_contact_details, business_category, about, business_email, phone_number, instagram, street_address, city_province, postal_code, hours_mon_fri, hours_sat, hours_sun, show_opening_hours, custom_domain, custom_domain_status, page_title, meta_description, allow_indexing, social_title, social_description, social_image_url";

export type PublicWebsiteSettings = {
  typography: string | null;
  headline: string | null;
  supportingMessage: string | null;
  coverPhotoUrl: string | null;
  showFeaturedServices: boolean;
  businessCategory: string | null;
  about: string | null;
  instagram: string | null;
  contact: { email: string | null; phone: string | null; streetAddress: string | null; cityProvince: string | null; postalCode: string | null } | null;
  hours: { monFri: string | null; sat: string | null; sun: string | null } | null;
  customDomain: string | null;
  seo: {
    pageTitle: string | null;
    metaDescription: string | null;
    allowIndexing: boolean;
    socialTitle: string | null;
    socialDescription: string | null;
    socialImageUrl: string | null;
  };
};

/** an explicit allow list, so a column added to tenant_settings is never published by accident */
export function publicWebsiteSettings(row: WebsiteSettingsRow): PublicWebsiteSettings {
  const showContact = row.show_contact_details !== false;
  const showHours = row.show_opening_hours !== false;
  return {
    typography: row.typography,
    headline: row.headline,
    supportingMessage: row.supporting_message,
    coverPhotoUrl: row.cover_photo_url,
    showFeaturedServices: row.show_featured_services !== false,
    businessCategory: row.business_category,
    about: row.about,
    instagram: row.instagram,
    contact: showContact
      ? { email: row.business_email, phone: row.phone_number, streetAddress: row.street_address, cityProvince: row.city_province, postalCode: row.postal_code }
      : null,
    hours: showHours ? { monFri: row.hours_mon_fri, sat: row.hours_sat, sun: row.hours_sun } : null,
    // a domain is only shown once its dns check has passed
    customDomain: row.custom_domain_status === "active" ? row.custom_domain : null,
    seo: {
      pageTitle: row.page_title,
      metaDescription: row.meta_description,
      allowIndexing: row.allow_indexing !== false,
      socialTitle: row.social_title,
      socialDescription: row.social_description,
      socialImageUrl: row.social_image_url,
    },
  };
}
