import { z } from "zod";
import { reviewDisplaySchema } from "./review-display.ts";
import { isWebsitePhone } from "../website-phone.ts";
import { PLATFORM_DOMAIN, RESERVED_SUBDOMAINS } from "../tenant/constants.ts";
import { isPlatformOwnedDomain } from "../tenant/domain-dns.ts";

export const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;
export const SUBDOMAIN_REGEX = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])?$/;
export const CUSTOM_DOMAIN_REGEX = /^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
export const PLATFORM_DOMAIN_TAKEN = "Use your own domain. Fides addresses are set under Website address.";

/** a domain the business can connect: well formed and not a fides address */
export function isConnectableDomain(value: string): boolean {
  return CUSTOM_DOMAIN_REGEX.test(value) && !isPlatformOwnedDomain(value, PLATFORM_DOMAIN);
}

export const subdomainSchema = z
  .string()
  .min(3, "Subdomain must be at least 3 characters")
  .max(40, "Subdomain cannot exceed 40 characters")
  .toLowerCase()
  .regex(
    SUBDOMAIN_REGEX,
    "Subdomain can only contain lowercase letters, numbers, and hyphens (cannot start or end with a hyphen)"
  )
  .refine((slug) => !RESERVED_SUBDOMAINS.has(slug), {
    message: "This website address is reserved for system use.",
  });

export const customDomainSchema = z
  .string()
  .max(100, "Domain name is too long")
  .regex(
    CUSTOM_DOMAIN_REGEX,
    "Please enter a valid domain name (e.g. www.yourbusiness.com)"
  )
  .refine((value) => !isPlatformOwnedDomain(value, PLATFORM_DOMAIN), PLATFORM_DOMAIN_TAKEN);

export const aboutPageFields = {
  heading: { label: "About page headline", maxLength: 200, rows: 1 },
  story: { label: "Our story", maxLength: 2000, rows: 4 },
  mission: { label: "Our mission", maxLength: 2000, rows: 4 },
  expectations: { label: "What customers can expect", maxLength: 2000, rows: 4 },
} as const;

const photoUrlSchema = z.url({ protocol: /^https?$/ }).max(2048).optional();
const aboutTitleSchema = z.string().trim().max(200).optional();

export const ABOUT_EXPECTATION_COUNT = 3;

export const aboutPageSchema = z.object({
  heroPhotoUrl: photoUrlSchema,
  heroPhotoAlt: z.string().trim().max(200).optional(),
  missionPhotoUrl: photoUrlSchema,
  missionPhotoAlt: z.string().trim().max(200).optional(),
  storyHeading: aboutTitleSchema,
  missionHeading: aboutTitleSchema,
  expectationsHeading: aboutTitleSchema,
  expectationCards: z.array(z.object({
    title: z.string().trim().max(120),
    description: z.string().trim().max(500),
  })).max(ABOUT_EXPECTATION_COUNT).optional(),
  closingHeading: aboutTitleSchema,
  closingMessage: z.string().trim().max(500).optional(),
  heading: z.string().trim().max(aboutPageFields.heading.maxLength).optional(),
  story: z.string().trim().max(aboutPageFields.story.maxLength).optional(),
  mission: z.string().trim().max(aboutPageFields.mission.maxLength).optional(),
  expectations: z.string().trim().max(aboutPageFields.expectations.maxLength).optional(),
});

export type AboutPageContent = z.infer<typeof aboutPageSchema>;

export function readAboutPageContent(value: unknown): AboutPageContent {
  const parsed = aboutPageSchema.safeParse(value);
  return parsed.success ? parsed.data : {};
}

export const contactPageFields = {
  heroHeading: { label: "Contact page headline", maxLength: 200, rows: 2 },
  heroDescription: { label: "Contact page description", maxLength: 1000, rows: 3 },
  detailsHeading: { label: "Direct details heading", maxLength: 120, rows: 1 },
  detailsDescription: { label: "Direct details description", maxLength: 500, rows: 2 },
  ctaHeading: { label: "Closing section heading", maxLength: 200, rows: 2 },
  ctaDescription: { label: "Closing section description", maxLength: 1000, rows: 3 },
  openingHours: { maxCount: 7, hoursMaxLength: 100 },
} as const;

export const contactWeekdays = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

export type ContactWeekday = (typeof contactWeekdays)[number];

export const contactOpeningHourSchema = z.object({
  id: z.string().min(1).max(80),
  days: z.array(z.enum(contactWeekdays)).min(1).max(contactWeekdays.length),
  opensAt: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  closesAt: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  isClosed: z.boolean(),
  customHours: z.string().trim().max(contactPageFields.openingHours.hoursMaxLength).optional(),
});

export type ContactOpeningHour = z.infer<typeof contactOpeningHourSchema>;

const contactPageShapeSchema = z.object({
  heroHeading: z.string().trim().max(contactPageFields.heroHeading.maxLength).optional(),
  heroDescription: z.string().trim().max(contactPageFields.heroDescription.maxLength).optional(),
  heroPhotoUrl: photoUrlSchema,
  heroPhotoAlt: z.string().trim().max(200).optional(),
  detailsHeading: z.string().trim().max(contactPageFields.detailsHeading.maxLength).optional(),
  detailsDescription: z.string().trim().max(contactPageFields.detailsDescription.maxLength).optional(),
  ctaHeading: z.string().trim().max(contactPageFields.ctaHeading.maxLength).optional(),
  ctaDescription: z.string().trim().max(contactPageFields.ctaDescription.maxLength).optional(),
  openingHours: z.array(contactOpeningHourSchema).max(contactPageFields.openingHours.maxCount).optional(),
  locationLatitude: z.number().min(-90).max(90).optional(),
  locationLongitude: z.number().min(-180).max(180).optional(),
});

export const contactPageSchema = contactPageShapeSchema.superRefine((content, context) => {
  if ((content.locationLatitude === undefined) !== (content.locationLongitude === undefined)) {
    context.addIssue({
      code: "custom",
      path: [content.locationLatitude === undefined ? "locationLatitude" : "locationLongitude"],
      message: "Select a complete map location.",
    });
  }
  const seenDays = new Set<string>();
  content.openingHours?.forEach((openingHour, index) => {
    openingHour.days.forEach((day) => {
      if (seenDays.has(day)) {
        context.addIssue({
          code: "custom",
          path: ["openingHours", index, "days"],
          message: "Each day can only be listed once.",
        });
      } else {
        seenDays.add(day);
      }
      });
  });
});

export type ContactPageContent = z.infer<typeof contactPageSchema>;

export function readContactPageContent(value: unknown): ContactPageContent {
  const parsed = contactPageSchema.safeParse(value);
  if (parsed.success) return parsed.data;

  const legacyPage = contactPageShapeSchema.omit({ openingHours: true }).safeParse(value);
  if (!legacyPage.success || typeof value !== "object" || value === null || !("openingHours" in value)) {
    return {};
  }
  const legacySchedules = z.array(z.object({
    id: z.string().optional(),
    day: z.string().optional(),
    dayLabel: z.string().optional(),
    hours: z.string().max(contactPageFields.openingHours.hoursMaxLength),
  })).safeParse(value.openingHours);
  if (!legacySchedules.success) return legacyPage.data;

  const openingHours = legacySchedules.data.flatMap((schedule, index) => {
    const dayLabel = schedule.dayLabel ?? schedule.day ?? "";
    let days = contactWeekdays.filter((day) => new RegExp(`\\b${day}\\b`, "i").test(dayLabel));
    if (days.length === 0 && /weekday/i.test(dayLabel)) days = contactWeekdays.slice(0, 5);
    if (days.length === 0 && /weekend/i.test(dayLabel)) days = contactWeekdays.slice(5);
    // "monday – friday" names only the ends of the range
    if (days.length === 2 && /day\s*(?:[–-]|to)\s*[a-z]+day/i.test(dayLabel)) {
      days = contactWeekdays.slice(contactWeekdays.findIndex((day) => day === days[0]), contactWeekdays.findIndex((day) => day === days[1]) + 1);
    }
    if (days.length === 0) return [];

    const timeRange = schedule.hours.match(/^(\d{1,2}):(\d{2})\s*([ap]m)\s*[–-]\s*(\d{1,2}):(\d{2})\s*([ap]m)$/i);
    const toTime = (hour: string, minute: string, period: string): string => {
      const parsedHour = Number(hour) % 12 + (period.toLowerCase() === "pm" ? 12 : 0);
      return `${String(parsedHour).padStart(2, "0")}:${minute}`;
    };
    const isClosed = schedule.hours.trim().toLowerCase() === "closed";
    return [{
      id: schedule.id?.slice(0, 80) || `legacy-schedule-${index + 1}`,
      days,
      opensAt: timeRange ? toTime(timeRange[1], timeRange[2], timeRange[3]) : "09:00",
      closesAt: timeRange ? toTime(timeRange[4], timeRange[5], timeRange[6]) : "18:00",
      isClosed,
      ...(!isClosed && !timeRange && schedule.hours.trim() ? { customHours: schedule.hours.trim() } : {}),
    }];
  });
  const normalized = contactPageSchema.safeParse({ ...legacyPage.data, openingHours });
  return normalized.success ? normalized.data : legacyPage.data;
}

const baseWebsiteSettingsFields = {
  // Brand identity
  businessName: z.string().min(1, "Business name is required").max(100),
  logoInitials: z.string().trim().min(1).max(4),
  logoUrl: z.string().optional().or(z.literal("")),
  typography: z.string().min(1).default("Ovo + Mulish"),
  mainColor: z
    .string()
    .regex(HEX_COLOR_REGEX, "Main color must be a 6-character hex code"),
  secondaryColor: z
    .string()
    .regex(HEX_COLOR_REGEX, "Secondary color must be a 6-character hex code"),
  accentColor: z
    .string()
    .regex(HEX_COLOR_REGEX, "Accent color must be a 6-character hex code"),

  // Homepage content
  headline: z.string().min(1, "Headline is required").max(200),
  supportingMessage: z.string().max(500).default(""),
  coverPhotoName: z.string().max(100).default(""),
  coverPhotoUrl: z.string().optional().or(z.literal("")),
  homepageAboutPhotoUrl: photoUrlSchema.nullable(),
  showFeaturedServices: z.boolean().default(true),
  reviewDisplay: reviewDisplaySchema.optional(),
  showContactDetails: z.boolean().default(true),

  // Business info & contact
  businessCategory: z.string().min(1).max(50).default("Beauty & wellness"),
  about: z.string().max(1000).default(""),
  aboutPage: aboutPageSchema.default({}),
  contactPage: contactPageSchema.default({}),
  businessEmail: z.string().email("Please enter a valid business email"),
  phoneNumber: z.string().refine(isWebsitePhone, "Enter +63 followed by up to 10 digits.").default(""),
  instagram: z.string().max(100).default(""),

  // Location & opening hours
  streetAddress: z.string().max(200).default(""),
  cityProvince: z.string().max(100).default(""),
  postalCode: z.string().max(20).default(""),
  hoursMonFri: z.string().max(50).default("9:00 AM – 6:00 PM"),
  hoursSat: z.string().max(50).default("10:00 AM – 5:00 PM"),
  hoursSun: z.string().max(50).default("Closed"),
  timeZone: z.string().max(50).default("Asia/Manila (UTC+08:00)"),
  showOpeningHours: z.boolean().default(true),

  // Website address & custom domain
  subdomain: subdomainSchema,
  customDomain: z.string().trim().toLowerCase().max(100)
    .refine((value) => value === "" || isConnectableDomain(value), "Enter a domain you own, e.g. www.yourbusiness.com")
    .default(""),
  isDomainVerified: z.boolean().default(false),
  isPublished: z.boolean().default(true),

  // Search & sharing
  pageTitle: z.string().max(100).default(""),
  metaDescription: z.string().max(300).default(""),
  allowIndexing: z.boolean().default(true),
  socialTitle: z.string().max(100).default(""),
  socialDescription: z.string().max(300).default(""),
  socialImageUrl: z.string().optional().or(z.literal("")),
  socialImageName: z.string().max(100).optional().or(z.literal("")),
};

export const COVER_PHOTO_REQUIRED = "Upload a homepage cover photo before publishing.";

export const websiteSettingsSchema = z.object(baseWebsiteSettingsFields).superRefine((settings, ctx) => {
  if (settings.isPublished && !settings.coverPhotoUrl?.trim()) {
    ctx.addIssue({ code: "custom", path: ["coverPhotoUrl"], message: COVER_PHOTO_REQUIRED });
  }
});

export const websiteSettingsDraftSchema = z.object({
  ...baseWebsiteSettingsFields,
  businessEmail: z.union([
    z.literal(""),
    z.string().email("Please enter a valid business email"),
  ]),
});

export const aboutPhotoAssetTypeSchema = z.enum(["about-hero", "about-mission"]);
export type AboutPhotoAssetType = z.infer<typeof aboutPhotoAssetTypeSchema>;

export const assetTypeSchema = z.enum(["logo", "cover", "social", "homepage-about", "contact-hero", ...aboutPhotoAssetTypeSchema.options]);
export type WebsiteAssetType = z.infer<typeof assetTypeSchema>;

export const aboutPhotoFields = {
  "about-hero": { url: "heroPhotoUrl", alt: "heroPhotoAlt", label: "Hero photo" },
  "about-mission": { url: "missionPhotoUrl", alt: "missionPhotoAlt", label: "Mission photo" },
} as const satisfies Record<AboutPhotoAssetType, { url: keyof AboutPageContent; alt: keyof AboutPageContent; label: string }>;

export const ALLOWED_LOGO_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/svg+xml",
]);

export const ALLOWED_COVER_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);

export const ALLOWED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/svg+xml",
]);

export const MAX_FILE_SIZES: Record<z.infer<typeof assetTypeSchema>, number> = {
  logo: 2 * 1024 * 1024, // 2MB
  cover: 5 * 1024 * 1024, // 5MB
  social: 4 * 1024 * 1024, // 4MB
  "homepage-about": 3 * 1024 * 1024,
  "contact-hero": 3 * 1024 * 1024,
  "about-hero": 3 * 1024 * 1024,
  "about-mission": 3 * 1024 * 1024,
};
export function isRasterWebsiteAsset(assetType: WebsiteAssetType): boolean {
  return assetType !== "logo" && assetType !== "social";
}

export function validateWebsiteAsset(file: File, assetType: WebsiteAssetType): string | null {
  const raster = isRasterWebsiteAsset(assetType);
  const allowed = raster ? ALLOWED_COVER_MIME_TYPES : ALLOWED_MIME_TYPES;
  if (!allowed.has(file.type)) {
    return raster ? "Choose a PNG, JPEG, or WebP image." : "Choose a PNG, JPEG, WebP, or SVG image.";
  }
  if (file.size === 0) return "Choose an image that is not empty.";
  const maxBytes = MAX_FILE_SIZES[assetType];
  if (file.size > maxBytes) return `Choose an image up to ${maxBytes / (1024 * 1024)} MB.`;
  return null;
}
