import { z } from "zod";

const TENANT_SLUG_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_LABEL_REGEX = /^(\d{1,2}):([0-5]\d)(?::[0-5]\d)?\s*(AM|PM)?$/i;

function isValidCalendarDate(dateKey: string): boolean {
  if (!DATE_KEY_REGEX.test(dateKey)) return false;
  const [year, month, day] = dateKey.split("-").map(Number);
  if (!year || !month || !day) return false;
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

function dateKeyDiffDays(fromDate: string, toDate: string): number {
  const fromMs = Date.parse(`${fromDate}T00:00:00Z`);
  const toMs = Date.parse(`${toDate}T00:00:00Z`);
  return Math.round((toMs - fromMs) / (24 * 60 * 60 * 1000));
}

function uniqueUuidArraySchema(
  maxItems: number,
  invalidMessage: string,
  maxMessage: string
) {
  return z
    .array(z.uuid(invalidMessage))
    .max(maxItems, maxMessage)
    .transform((items) => Array.from(new Set(items)));
}

export const tenantSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Business slug is required.")
  .max(63, "Business slug is too long.")
  .regex(TENANT_SLUG_REGEX, "Invalid business slug.");

export const dateKeySchema = z
  .string()
  .trim()
  .refine(isValidCalendarDate, "Enter a valid calendar date (YYYY-MM-DD).");

export const staffSelectionSchema = z
  .union([z.literal("any"), z.uuid("Invalid staff member identifier.")])
  .nullable()
  .optional()
  .transform((value) => (value === "any" || value === undefined ? null : value));

/**
 * Safe validation for `?service=` and `?package=` URL query parameters on `/[slug]/book`.
 * Malformed or non-UUID values fail validation cleanly so callers fall back to `null`.
 */
export const bookingQueryParamsSchema = z.object({
  service: z.uuid("Invalid service identifier.").optional(),
  package: z.uuid("Invalid package identifier.").optional(),
});

export type BookingQueryParamsInput = z.infer<typeof bookingQueryParamsSchema>;

/**
 * Safely extracts and validates a `?service=` query parameter without throwing.
 */
export function parseBookingServiceQueryParam(
  rawService: string | string[] | undefined
): string | null {
  if (typeof rawService !== "string") return null;
  const trimmed = rawService.trim();
  if (!trimmed) return null;
  const parsed = bookingQueryParamsSchema.safeParse({ service: trimmed });
  return parsed.success && parsed.data.service ? parsed.data.service : null;
}

/**
 * Safely extracts and validates a `?package=` query parameter without throwing.
 */
export function parseBookingPackageQueryParam(
  rawPackage: string | string[] | undefined
): string | null {
  if (typeof rawPackage !== "string") return null;
  const trimmed = rawPackage.trim();
  if (!trimmed) return null;
  const parsed = bookingQueryParamsSchema.safeParse({ package: trimmed });
  return parsed.success && parsed.data.package ? parsed.data.package : null;
}

export const getAvailableSlotsInputSchema = z
  .object({
    slug: tenantSlugSchema,
    serviceId: z.uuid("Choose a valid service.").nullable().optional(),
    extraServiceIds: uniqueUuidArraySchema(
      10,
      "Invalid additional service identifier.",
      "You can select up to 10 additional services."
    ).default([]),
    packageIds: uniqueUuidArraySchema(
      10,
      "Invalid package identifier.",
      "You can select up to 10 packages."
    ).default([]),
    addonIds: uniqueUuidArraySchema(
      20,
      "Invalid add-on identifier.",
      "You can select up to 20 add-ons."
    ).default([]),
    staffId: staffSelectionSchema,
    branchId: z.uuid("Choose a valid branch.").optional(),
    fromDate: dateKeySchema,
    toDate: dateKeySchema,
  })
  .superRefine((value, ctx) => {
    const hasCatalogSelection =
      Boolean(value.serviceId) ||
      value.extraServiceIds.length > 0 ||
      value.packageIds.length > 0;
    if (!hasCatalogSelection) {
      ctx.addIssue({
        code: "custom",
        path: ["serviceId"],
        message: "Choose at least one service or package.",
      });
    }

    const span = dateKeyDiffDays(value.fromDate, value.toDate);
    if (span < 0) {
      ctx.addIssue({
        code: "custom",
        path: ["toDate"],
        message: "End date must be on or after start date.",
      });
    } else if (span > 30) {
      ctx.addIssue({
        code: "custom",
        path: ["toDate"],
        message: "Availability range cannot exceed 31 days.",
      });
    }
  });

export type GetAvailableSlotsInput = z.infer<typeof getAvailableSlotsInputSchema>;

export const previewAppointmentConflictInputSchema = z
  .object({
    slug: tenantSlugSchema,
    serviceId: z.uuid("Choose a valid service.").nullable().optional(),
    extraServiceIds: uniqueUuidArraySchema(
      10,
      "Invalid additional service identifier.",
      "You can select up to 10 additional services."
    ).default([]),
    packageIds: uniqueUuidArraySchema(
      10,
      "Invalid package identifier.",
      "You can select up to 10 packages."
    ).default([]),
    addonIds: uniqueUuidArraySchema(
      20,
      "Invalid add-on identifier.",
      "You can select up to 20 add-ons."
    ).default([]),
    staffId: staffSelectionSchema,
    branchId: z.uuid("Choose a valid branch.").optional(),
    startsAt: z.iso.datetime({
      offset: true,
      message: "Choose a valid ISO-8601 appointment time.",
    }),
  })
  .superRefine((value, ctx) => {
    const hasCatalogSelection =
      Boolean(value.serviceId) ||
      value.extraServiceIds.length > 0 ||
      value.packageIds.length > 0;
    if (!hasCatalogSelection) {
      ctx.addIssue({
        code: "custom",
        path: ["serviceId"],
        message: "Choose at least one service or package.",
      });
    }
  });

export type PreviewAppointmentConflictInput = z.infer<
  typeof previewAppointmentConflictInputSchema
>;

const bookingContactShape = {
  customerName: z.string().trim().min(1, "Full name is required.").max(120),
  customerEmail: z.string().trim().max(200).pipe(z.email("Enter a valid email address.")),
  customerPhone: z
    .string()
    .trim()
    .min(7, "Enter a valid phone number.")
    .max(30, "Phone number is too long.")
    .regex(/^[0-9+() .-]+$/, "Enter a valid phone number."),
  notes: z.string().trim().max(500, "Notes can be up to 500 characters.").optional(),
};

/** the booking fields before the "pick something to book" rule, so a variant can reshape them */
export const publicBookingBaseSchema = z.object({
  slug: tenantSlugSchema,
  serviceId: z.uuid("Choose a valid service.").nullable().optional(),
  extraServiceIds: uniqueUuidArraySchema(
    10,
    "Invalid additional service identifier.",
    "You can select up to 10 additional services."
  ).default([]),
  packageIds: uniqueUuidArraySchema(
    10,
    "Invalid package identifier.",
    "You can select up to 10 packages."
  ).default([]),
  addonIds: uniqueUuidArraySchema(
    20,
    "Invalid add-on identifier.",
    "You can select up to 20 add-ons."
  ).default([]),
  staffId: staffSelectionSchema,
  branchId: z.uuid("Choose a valid branch.").optional(),
  startsAt: z.iso.datetime({
    offset: true,
    message: "Choose a valid ISO-8601 appointment time.",
  }),
  ...bookingContactShape,
});

/** a booking needs at least one service or package */
export function requireCatalogSelection(
  value: { serviceId?: string | null; extraServiceIds: string[]; packageIds: string[] },
  ctx: z.RefinementCtx,
): void {
  const hasCatalogSelection =
    Boolean(value.serviceId) || value.extraServiceIds.length > 0 || value.packageIds.length > 0;
  if (!hasCatalogSelection) {
    ctx.addIssue({
      code: "custom",
      path: ["serviceId"],
      message: "Choose at least one service or package.",
    });
  }
}

export const createPublicBookingInputSchema = publicBookingBaseSchema.superRefine(requireCatalogSelection);

export const bookingContactSchema = z.object(bookingContactShape);

export type CreatePublicBookingInput = z.infer<typeof createPublicBookingInputSchema>;

export const createDashboardAppointmentInputSchema = z
  .object({
    tenantIdParam: z.uuid("Invalid business identifier.").optional(),
    branchId: z.uuid("Invalid branch identifier.").optional(),
    customerName: z.string().trim().min(1, "Customer name is required.").max(120),
    customerId: z.uuid("Invalid customer identifier.").optional(),
    customerEmail: z
      .union([z.literal(""), z.email("Enter a valid email address.").max(200)])
      .optional()
      .transform((value) => (value ? value.trim() : undefined)),
    customerPhone: z.string().trim().max(40).optional(),
    serviceName: z.string().trim().max(160).optional(),
    serviceId: z.uuid("Invalid service identifier.").optional(),
    serviceIds: uniqueUuidArraySchema(
      15,
      "Invalid service identifier.",
      "You can select up to 15 services."
    ).default([]),
    packageIds: uniqueUuidArraySchema(
      10,
      "Invalid package identifier.",
      "You can select up to 10 packages."
    ).default([]),
    addonIds: uniqueUuidArraySchema(
      20,
      "Invalid add-on identifier.",
      "You can select up to 20 add-ons."
    ).default([]),
    staffName: z.string().trim().max(120).optional(),
    staffId: z
      .union([z.literal("any"), z.uuid("Invalid staff member identifier.")])
      .optional(),
    resourceId: z.uuid("Invalid resource identifier.").optional(),
    date: dateKeySchema.optional(),
    time: z
      .string()
      .trim()
      .regex(TIME_LABEL_REGEX, "Choose a valid appointment time.")
      .optional(),
    source: z.enum(["online", "walk_in", "phone"]).default("phone"),
    notes: z.string().trim().max(500).optional(),
  })
  .transform((value) => ({
    ...value,
    serviceIds: Array.from(
      new Set([
        ...(value.serviceId ? [value.serviceId] : []),
        ...value.serviceIds,
      ])
    ),
  }));

export type CreateDashboardAppointmentInput = z.infer<
  typeof createDashboardAppointmentInputSchema
>;

export const createWalkInAppointmentInputSchema = z
  .object({
    tenantId: z.uuid("Invalid business identifier.").optional(),
    customerName: z.string().trim().min(1, "Customer name is required.").max(120),
    customerEmail: z
      .union([z.literal(""), z.email("Enter a valid email address.").max(200)])
      .optional()
      .transform((value) => (value ? value.trim() : undefined)),
    customerPhone: z
      .string()
      .trim()
      .min(1, "Contact number is required.")
      .max(40),
    serviceId: z.uuid("Invalid service identifier.").nullable().optional(),
    serviceIds: uniqueUuidArraySchema(
      15,
      "Invalid service identifier.",
      "You can select up to 15 services."
    ).default([]),
    packageIds: uniqueUuidArraySchema(
      10,
      "Invalid package identifier.",
      "You can select up to 10 packages."
    ).default([]),
    addonIds: uniqueUuidArraySchema(
      20,
      "Invalid add-on identifier.",
      "You can select up to 20 add-ons."
    ).default([]),
    staffId: z.union([z.literal("any"), z.uuid("Invalid staff member identifier.")]),
    date: dateKeySchema,
    time: z.string().trim().regex(TIME_LABEL_REGEX, "Choose a valid appointment time."),
    notes: z.string().trim().max(500).optional(),
  })
  .transform((value) => ({
    ...value,
    serviceIds: Array.from(
      new Set([
        ...(value.serviceId ? [value.serviceId] : []),
        ...value.serviceIds,
      ])
    ),
  }))
  .superRefine((value, ctx) => {
    if (value.serviceIds.length === 0 && value.packageIds.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["serviceIds"],
        message: "Choose at least one active service or package.",
      });
    }
  });

export type CreateWalkInAppointmentInput = z.infer<
  typeof createWalkInAppointmentInputSchema
>;

export const customerCancelAppointmentInputSchema = z.object({
  tenantId: z.uuid("Invalid business identifier."),
  appointmentId: z.uuid("Invalid appointment identifier."),
  reason: z.string().trim().max(300).optional(),
});

export type CustomerCancelAppointmentInput = z.infer<
  typeof customerCancelAppointmentInputSchema
>;

export const customerRescheduleAppointmentInputSchema = z.object({
  tenantId: z.uuid("Invalid business identifier."),
  appointmentId: z.uuid("Invalid appointment identifier."),
  startsAt: z.iso.datetime({
    offset: true,
    message: "Choose a valid ISO-8601 appointment time.",
  }),
  expectedStart: z.iso.datetime({
    offset: true,
    message: "Missing current appointment timestamp.",
  }),
});

export type CustomerRescheduleAppointmentInput = z.infer<
  typeof customerRescheduleAppointmentInputSchema
>;

/**
 * Boundary parser for `tenant_settings` rows (reads both generated columns
 * and newer booking_settings migration columns without unsafe casts).
 */
export const tenantBookingSettingsRowSchema = z.object({
  booking_lead_time_minutes: z.number().int().min(0).optional().default(0),
  max_advance_days: z.number().int().min(0).optional().default(60),
  slot_interval_minutes: z.number().int().min(5).optional().default(30),
  default_buffer_minutes: z.number().int().min(0).optional().default(0),
  cancellation_window_hours: z.number().int().min(0).optional().default(24),
  reschedule_window_hours: z.number().int().min(0).optional().default(24),
  cancellation_policy_notes: z.string().nullable().optional().default(null),
  staff_assignment_mode: z
    .enum(["specific_staff", "any_available"])
    .optional()
    .default("any_available"),
  auto_confirm: z.boolean().optional().default(false),
  time_zone: z.string().nullable().optional().default(null),
  hours_mon_fri: z.string().nullable().optional().default(null),
  hours_sat: z.string().nullable().optional().default(null),
  hours_sun: z.string().nullable().optional().default(null),
});

export type TenantBookingSettingsRecord = z.infer<
  typeof tenantBookingSettingsRowSchema
>;
