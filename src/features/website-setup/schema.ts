import { z } from "zod";
import {
  isSetupPhone,
  normalizeSetupPhone,
  SETUP_COVER_PHOTO_REQUIRED,
  SETUP_PHONE_ERROR,
} from "./model.ts";
import { isPlatformOwnedDomain } from "../../lib/tenant/domain-dns.ts";
import { PLATFORM_DOMAIN } from "../../lib/tenant/constants.ts";

const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;
const CUSTOM_DOMAIN_REGEX = /^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

const optionalHttpUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine(
    (value) => value === "" || z.url({ protocol: /^https?$/ }).safeParse(value).success,
    "Please provide a valid image URL."
  );

// mirrors src/lib/tenant/constants.ts so schema stays runnable under node --test without @/ aliases
const RESERVED_SUBDOMAINS: ReadonlySet<string> = new Set([
  "www",
  "app",
  "admin",
  "application-update",
  "api",
  "dashboard",
  "auth",
  "static",
  "assets",
  "cdn",
  "login",
  "signup",
  "register",
  "request-account",
  "reset-password",
  "reset-request",
  "help",
  "billing",
  "mail",
  "docs",
  "portal",
  "status",
]);

export const setupSubdomainSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Subdomain must be at least 3 characters")
  .max(40, "Subdomain must be at most 40 characters")
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use only lowercase letters, numbers, and single hyphens")
  .refine(
    (val) => !RESERVED_SUBDOMAINS.has(val),
    "This website address is reserved by Fides"
  );

export const setupTenantInput = z.strictObject({
  tenantId: z.guid(),
});

export const checkSubdomainInput = z.strictObject({
  tenantId: z.guid(),
  subdomain: setupSubdomainSchema,
});

// inner data uses z.object (not strictObject) so extra editor fields added later pass cleanly
const setupDraftDataSchema = z.object({
  businessName: z.string().max(100).optional(),
  logoUrl: z.string().max(2048).optional(),
  logoInitials: z.string().max(4).optional(),
  typography: z.string().max(50).optional(),
  mainColor: z.string().max(20).optional(),
  secondaryColor: z.string().max(20).optional(),
  accentColor: z.string().max(20).optional(),
  headline: z.string().max(200).optional(),
  supportingMessage: z.string().max(500).optional(),
  coverPhotoName: z.string().max(100).optional(),
  coverPhotoUrl: z.string().max(2048).optional(),
  showFeaturedServices: z.boolean().optional(),
  showContactDetails: z.boolean().optional(),
  businessCategory: z.string().max(50).optional(),
  about: z.string().max(1000).optional(),
  businessEmail: z.string().max(254).optional(),
  phoneNumber: z.string().max(30).optional(),
  instagram: z.string().max(100).optional(),
  streetAddress: z.string().max(200).optional(),
  cityProvince: z.string().max(100).optional(),
  postalCode: z.string().max(20).optional(),
  hoursMonFri: z.string().max(50).optional(),
  hoursSat: z.string().max(50).optional(),
  hoursSun: z.string().max(50).optional(),
  timeZone: z.string().max(80).optional(),
  showOpeningHours: z.boolean().optional(),
  subdomain: z.string().max(40).optional(),
  customDomain: z.string().max(100).optional(),
  isDomainVerified: z.boolean().optional(),
  pageTitle: z.string().max(100).optional(),
  metaDescription: z.string().max(300).optional(),
  allowIndexing: z.boolean().optional(),
  socialTitle: z.string().max(100).optional(),
  socialDescription: z.string().max(300).optional(),
  socialImageUrl: z.string().max(2048).optional(),
  socialImageName: z.string().max(100).optional(),
});

export const saveSetupDraftInput = z.strictObject({
  tenantId: z.guid(),
  step: z.number().int().min(0).max(6),
  confirmedSubdomain: z.string().trim().toLowerCase().max(40),
  searchReviewed: z.boolean(),
  data: setupDraftDataSchema,
});

const setupPublishDataSchema = z
  .object({
    businessName: z.string().trim().min(1, "Business name is required").max(100),
    logoUrl: optionalHttpUrlSchema.optional().default(""),
    logoInitials: z.string().trim().max(4).default(""),
    typography: z.string().trim().min(1, "Choose a typography pairing.").max(50).default("Ovo + Mulish"),
    mainColor: z.string().regex(HEX_COLOR_REGEX, "Invalid main color hex code"),
    secondaryColor: z.string().regex(HEX_COLOR_REGEX, "Invalid secondary color hex code"),
    accentColor: z.string().regex(HEX_COLOR_REGEX, "Invalid accent color hex code"),
    headline: z.string().trim().min(1, "Headline is required").max(200),
    supportingMessage: z.string().max(500).default(""),
    coverPhotoName: z.string().max(100).default(""),
    coverPhotoUrl: optionalHttpUrlSchema.default(""),
    showFeaturedServices: z.boolean().default(true),
    showContactDetails: z.boolean().default(true),
    businessCategory: z.string().trim().min(1).max(50).default("Beauty & wellness"),
    about: z.string().max(1000).default(""),
    businessEmail: z.string().trim().max(254).pipe(z.email("Please enter a valid business email")),
    phoneNumber: z
      .string()
      .transform(normalizeSetupPhone)
      .refine((value) => value.length > 0 && isSetupPhone(value), SETUP_PHONE_ERROR),
    instagram: z.string().max(100).default(""),
    streetAddress: z.string().max(200).default(""),
    cityProvince: z.string().max(100).default(""),
    postalCode: z.string().max(20).default(""),
    hoursMonFri: z.string().max(50).default("9:00 AM – 6:00 PM"),
    hoursSat: z.string().max(50).default("10:00 AM – 5:00 PM"),
    hoursSun: z.string().max(50).default("Closed"),
    timeZone: z.string().max(80).default("Asia/Manila (UTC+08:00)"),
    showOpeningHours: z.boolean().default(true),
    subdomain: setupSubdomainSchema,
    customDomain: z
      .string()
      .trim()
      .toLowerCase()
      .max(100, "Domain name is too long")
      .refine(
        (value) => value === "" || (CUSTOM_DOMAIN_REGEX.test(value) && !isPlatformOwnedDomain(value, PLATFORM_DOMAIN)),
        "Please enter a valid domain name (e.g. www.yourbusiness.com)"
      )
      .default(""),
    isDomainVerified: z.boolean().default(false),
    pageTitle: z.string().max(100).default(""),
    metaDescription: z.string().max(300).default(""),
    allowIndexing: z.boolean().default(true),
    socialTitle: z.string().max(100).default(""),
    socialDescription: z.string().max(300).default(""),
    socialImageUrl: optionalHttpUrlSchema.optional().default(""),
    socialImageName: z.string().max(100).optional().default(""),
  })
  .superRefine((settings, ctx) => {
    if (!settings.logoUrl && !settings.logoInitials) {
      ctx.addIssue({ code: "custom", path: ["logoInitials"], message: "Add a logo or enter your initials." });
    }
    if (!settings.coverPhotoUrl) {
      ctx.addIssue({ code: "custom", path: ["coverPhotoUrl"], message: SETUP_COVER_PHOTO_REQUIRED });
    }
  });

export const publishSetupInput = z.strictObject({
  tenantId: z.guid(),
  data: setupPublishDataSchema,
});

export const uploadSetupAssetTypeSchema = z.enum(["logo", "cover"]);

export const dismissSetupInput = z.strictObject({
  tenantId: z.guid(),
});

export const markSetupCompleteInput = z.strictObject({
  tenantId: z.guid(),
});

export type SaveSetupDraftPayload = z.output<typeof saveSetupDraftInput>;
export type PublishSetupPayload = z.output<typeof publishSetupInput>;
