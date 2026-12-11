import { z } from "zod";

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be ${max} characters or fewer.`)
    .transform((value) => (value === "" ? null : value))
    .nullable()
    .optional();

const fields = {
  name: z.string().trim().min(1, "Enter a branch name.").max(80, "Branch name must be 80 characters or fewer."),
  address: optionalText(300, "Address"),
  phone: optionalText(40, "Phone number"),
  email: z
    .string()
    .trim()
    .max(254, "Email must be 254 characters or fewer.")
    .refine((value) => value === "" || z.email().safeParse(value).success, "Enter a valid email address.")
    .transform((value) => (value === "" ? null : value))
    .nullable()
    .optional(),
};

export const createBranchInput = z.object(fields);
export const updateBranchInput = z.object({ id: z.uuid(), ...fields });
export const branchActiveInput = z.object({ id: z.uuid(), active: z.boolean() });
export const selectBranchInput = z.object({ branchId: z.uuid() });
/** an empty list gives every branch */
export const memberBranchesInput = z.object({ profileId: z.uuid(), branchIds: z.array(z.uuid()).max(200) });

export type BranchFields = z.output<typeof createBranchInput>;
