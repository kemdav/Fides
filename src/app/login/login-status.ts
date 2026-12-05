import { AUTH_ERROR_MESSAGES } from "@/lib/auth/error-handler";

export type LoginStatus =
  | "default"
  | "loading"
  | "field-error"
  | "invalid-credentials"
  | "wrong-account"
  | "unverified-email"
  | "check-email"
  | "rate-limited"
  | "suspended"
  | "error";

export const LOGIN_STATUSES: readonly LoginStatus[] = [
  "default",
  "loading",
  "field-error",
  "invalid-credentials",
  "wrong-account",
  "unverified-email",
  "check-email",
  "rate-limited",
  "suspended",
];

type BannerCopy = { tone: "error" | "warning"; title: string; body: string };

export const BANNER_COPY: Partial<Record<LoginStatus, BannerCopy>> = {
  "invalid-credentials": {
    tone: "error",
    title: "Email or password is incorrect",
    body: "Check your details and try again, or reset your password.",
  },
  "wrong-account": {
    tone: "error",
    title: "This account cannot access this portal",
    body: "This login is for business owners. Use the login assigned to your account.",
  },
  "unverified-email": {
    tone: "warning",
    title: "Verify your email to continue",
    body: "Check your inbox for the verification link. You can request another email below.",
  },
  "check-email": {
    tone: "warning",
    title: "Check your email",
    body: "If eligible, you’ll receive a verification email. Check your inbox and spam folder.",
  },
  "rate-limited": {
    tone: "warning",
    title: "Too many sign-in attempts",
    body: "Please wait before trying again. Your account is temporarily rate-limited.",
  },
  suspended: {
    tone: "warning",
    title: "Your business account is suspended",
    body: "Contact Fides support to review your account status before signing in.",
  },
};

export const EMAIL_FORMAT_MESSAGE = "Enter a valid email address, for example name@example.com.";

export function emailFieldMessage(message: string | undefined): string | undefined {
  if (!message) return undefined;
  return message.startsWith("Enter a valid email") ? EMAIL_FORMAT_MESSAGE : message;
}

export function statusFromResult(error: string | null, hasFieldErrors: boolean): LoginStatus {
  if (hasFieldErrors) return "field-error";
  if (!error) return "default";
  if (error === AUTH_ERROR_MESSAGES.INVALID_CREDENTIALS) return "invalid-credentials";
  if (error === AUTH_ERROR_MESSAGES.NOT_OWNER) return "wrong-account";
  if (error === AUTH_ERROR_MESSAGES.EMAIL_NOT_CONFIRMED) return "unverified-email";
  if (error === AUTH_ERROR_MESSAGES.SUSPENDED) return "suspended";
  if (error === AUTH_ERROR_MESSAGES.RATE_LIMITED || /^too many login attempts/i.test(error)) return "rate-limited";
  return "error";
}
