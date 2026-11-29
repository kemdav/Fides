// ui states for the customer login card, matching the figma variants
// (authentication / customer login card). "focused" is not a prop: it is the
// native focus style of the shared inputs.
export type CustomerLoginStatus =
  | "default"
  | "submitting"
  | "field-error"
  | "invalid-credentials"
  | "unverified-email"
  | "verification-sent"
  | "rate-limited";

export type CustomerLoginFieldErrors = {
  email?: string;
  password?: string;
};
