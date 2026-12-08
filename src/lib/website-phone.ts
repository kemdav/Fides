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
