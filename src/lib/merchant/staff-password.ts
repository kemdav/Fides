import { z } from "zod";

export const staffPasswordRequirements = [
  { label: "At least 8 characters", passes: (value: string) => Array.from(value).length >= 8 },
  { label: "At least one uppercase letter", passes: (value: string) => /[A-Z]/.test(value) },
  { label: "At least one lowercase letter", passes: (value: string) => /[a-z]/.test(value) },
  { label: "At least one number", passes: (value: string) => /[0-9]/.test(value) },
  { label: "At least one special character (e.g. !, @, #)", passes: (value: string) => /[\p{P}\p{S}]/u.test(value) },
] as const;

export const staffPasswordSchema = z.string()
  .refine((value) => staffPasswordRequirements.every(({ passes }) => passes(value)), {
    message: "Your password must meet all five requirements.",
  });
