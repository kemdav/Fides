import { z } from "zod";

const id = z.uuid();
const categoryName = z.string().trim().min(1, "Enter a category name.").max(80);
const categoryTarget = z.object({ tenantId: id, id });

export const categoryMutationSchema = z.discriminatedUnion("operation", [
  z.object({ operation: z.literal("create"), tenantId: id, name: categoryName }),
  categoryTarget.extend({ operation: z.literal("rename"), name: categoryName }),
  categoryTarget.extend({ operation: z.enum(["archive", "restore", "up", "down"]) }),
  categoryTarget.extend({ operation: z.literal("move"), targetId: id, before: z.boolean() })
    .refine(({ id, targetId }) => id !== targetId, "Choose a different category position."),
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
  staffIds: z.array(id),
  photo: servicePhotoSchema.nullable().optional(),
});

export type CategoryMutation = z.infer<typeof categoryMutationSchema>;
export type SaveServiceInput = z.infer<typeof saveServiceSchema>;
