import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().min(1, "Enter your business email address.").email("Enter a valid email address, e.g. maria@bellavita.ph."),
  password: z.string().min(1, "Enter your password."),
});

export type LoginFieldErrors = { email?: string; password?: string };

export function loginFieldErrors(error: z.ZodError): LoginFieldErrors {
  const fields: LoginFieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if ((key === "email" || key === "password") && !fields[key]) fields[key] = issue.message;
  }
  return fields;
}

/** Only allow post-login redirects into the dashboard (no open redirects). */
export function safeRedirect(value: unknown): string {
  const fallback = "/dashboard";
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || /[\\\r\n\t]/.test(value)) return fallback;
  const destination = new URL(value, "https://workspace.invalid");
  const { pathname, search } = destination;
  if (/^\/(?:[a-z0-9-]+\/)?dashboard(?:\/|$)/.test(pathname) ||
    pathname === "/tenant-dashboard" || pathname === "/overview" || pathname === "/appointments") {
    return `${pathname}${search}`;
  }
  return fallback;
}

export type LoginInput = z.infer<typeof loginSchema>;
