import { z } from "zod";

export const staffPasswordRequirements = [
  { label: "Use 8 or more characters", passes: (value: string) => Array.from(value).length >= 8 },
  { label: "Include an uppercase letter (A-Z)", passes: (value: string) => /[A-Z]/.test(value) },
  { label: "Include a lowercase letter (a-z)", passes: (value: string) => /[a-z]/.test(value) },
  { label: "Include a number (0-9)", passes: (value: string) => /[0-9]/.test(value) },
  { label: "Include a special character, such as !, @, or #", passes: (value: string) => /[\p{P}\p{S}]/u.test(value) },
] as const;

export const staffPasswordSchema = z.string()
  .refine((value) => staffPasswordRequirements.every(({ passes }) => passes(value)), {
    message: "Your password must meet all five requirements.",
  });
