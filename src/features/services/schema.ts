import { z } from "zod";

const id = z.uuid();
const categoryName = z.string().trim().min(1, "Enter a category name.").max(80);
const categoryTarget = z.object({ tenantId: id, id });
const categoryOrder = z.array(id).min(2)
  .refine((ids) => new Set(ids).size === ids.length, "Each category must appear once.");

export const categoryMutationSchema = z.discriminatedUnion("operation", [
  z.object({ operation: z.literal("create"), tenantId: id, name: categoryName }),
  categoryTarget.extend({ operation: z.literal("rename"), name: categoryName }),
  categoryTarget.extend({ operation: z.literal("delete") }),
  categoryTarget.extend({ operation: z.enum(["archive", "restore", "up", "down"]) }),
  categoryTarget.extend({ operation: z.literal("move"), targetId: id, before: z.boolean() })
    .refine(({ id, targetId }) => id !== targetId, "Choose a different category position."),
  z.object({ operation: z.literal("reorder"), tenantId: id, categoryIds: categoryOrder }),
  z.object({
    operation: z.literal("saveChanges"),
    tenantId: id,
    categoryIds: categoryOrder.optional(),
    deletedIds: z.array(id).refine((ids) => new Set(ids).size === ids.length, "Each category can be deleted once.").default([]),
    renames: z.array(z.object({ id, name: categoryName }))
      .refine((renames) => new Set(renames.map(({ id }) => id)).size === renames.length, "Each category can be renamed once."),
  }).refine(({ categoryIds, renames, deletedIds }) => Boolean(categoryIds || renames.length || deletedIds.length), "Make a change before saving."),
]);

export const PHOTO_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;

export const servicePhotoSchema = z.file().min(1).max(3 * 1024 * 1024, "Choose a photo under 3 MB.")
  .mime(Object.keys(PHOTO_TYPES), "Choose a JPG, PNG, or WebP photo.");

export const saveServiceSchema = z.object({
  tenantId: id,
  id: id.optional(),
  name: z.string().trim().min(1, "Enter a service title.").max(160),
  description: z.string().trim().max(5000),
  durationMinutes: z.int32().positive(),
  bufferMinutes: z.int32().nonnegative(),
  priceCents: z.int32().nonnegative(),
  categoryId: id.nullable(),
  active: z.boolean(),
  featured: z.boolean().default(false),
  staffIds: z.array(id),
  photo: servicePhotoSchema.optional(),
}).superRefine((data, ctx) => {
  if (!data.id && !data.photo) {
    ctx.addIssue({
      code: "custom",
      path: ["photo"],
      message: "Please upload a service photo.",
    });
  }
});

export const catalogItemSchema = z.object({ tenantId: id, id });
export const catalogStatusSchema = catalogItemSchema.extend({ active: z.boolean() });

const itemFields = {
  tenantId: id,
  description: z.string().trim().max(5000, "Descriptions can be up to 5,000 characters.").optional(),
  priceCents: z.int32("Enter a valid price.").nonnegative("Price cannot be negative."),
  durationMinutes: z.int32("Enter a whole number of minutes.").nonnegative("Duration cannot be negative."),
  active: z.boolean().optional(),
};
const serviceList = z.array(id).max(100).refine((ids) => new Set(ids).size === ids.length, "Each service can be chosen once.");

export const createPackageSchema = z.object({
  ...itemFields,
  name: z.string().trim().min(1, "Package name is required.").max(160),
  serviceIds: serviceList.min(1, "At least one service must be bundled in the package."),
});
export const updatePackageSchema = createPackageSchema.extend({ id });

export const createAddonSchema = z.object({
  ...itemFields,
  name: z.string().trim().min(1, "Add-on name is required.").max(160),
  applicableServiceIds: serviceList.optional(),
});
export const updateAddonSchema = createAddonSchema.extend({ id });

export type CategoryMutation = z.infer<typeof categoryMutationSchema>;
export type SaveServiceInput = z.infer<typeof saveServiceSchema>;
