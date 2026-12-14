export const WEBSITE_PHONE_PREFIX = "+63";
export const WEBSITE_PHONE_MAX_DIGITS = 10;

export function isWebsitePhone(value: string): boolean {
  return value === "" || (/^\+63[0-9]+$/.test(value) && value.length <= WEBSITE_PHONE_PREFIX.length + WEBSITE_PHONE_MAX_DIGITS);
}

/** normalize older philippine numbers while keeping invalid numbers available for correction */
export function normalizeWebsitePhone(value: string): string {
  const trimmed = value.trim();
  if (!/^[+0-9().\s-]+$/.test(trimmed)) return trimmed;

  const compact = trimmed.replace(/[().\s-]/g, "");
  if (/^0[0-9]+$/.test(compact)) return WEBSITE_PHONE_PREFIX + compact.slice(1);
  if (/^63[0-9]{9,}$/.test(compact)) return "+" + compact;
  if (/^[2-9][0-9]{8,9}$/.test(compact)) return WEBSITE_PHONE_PREFIX + compact;
  return compact;
}

/** extract up to 10 national digits for a fixed +63 input, stripping leading +63, 639..., or 0 */
export function extractWebsitePhoneDigits(value: string): string {
  let digits = value.replace(/\D/g, "");
  if (digits.startsWith("639") || (digits.startsWith("63") && digits.length > WEBSITE_PHONE_MAX_DIGITS)) {
    digits = digits.slice(2);
  }
  if (digits.startsWith("0")) {
    digits = digits.slice(1);
  }
  return digits.slice(0, WEBSITE_PHONE_MAX_DIGITS);
}
