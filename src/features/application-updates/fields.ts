/** the business details an administrator can ask an applicant to correct */
export const BUSINESS_FIELDS = [
  { key: "business_name", label: "Business name", max: 120 },
  { key: "business_type", label: "Business type", max: 80 },
  { key: "established_year", label: "Year established", max: 4 },
  { key: "street_address", label: "Street address", max: 200 },
  { key: "city", label: "City", max: 80 },
  { key: "province", label: "Province", max: 80 },
  { key: "zip_code", label: "ZIP code", max: 12 },
] as const;

export type BusinessFieldKey = (typeof BUSINESS_FIELDS)[number]["key"];

export const businessFieldKeys = BUSINESS_FIELDS.map((field) => field.key) as [BusinessFieldKey, ...BusinessFieldKey[]];

export function businessFieldLabel(key: string): string {
  return BUSINESS_FIELDS.find((field) => field.key === key)?.label ?? key;
}

/** why a value cannot be saved, or null when it can */
export function businessValueProblem(key: BusinessFieldKey, value: string): string | null {
  const trimmed = value.trim();
  const label = businessFieldLabel(key);
  if (!trimmed) return `Enter the ${label.toLowerCase()}.`;
  const field = BUSINESS_FIELDS.find((item) => item.key === key);
  if (field && trimmed.length > field.max) return `Use ${field.max} characters or fewer.`;
  if (key === "established_year") {
    const year = Number(trimmed);
    if (!Number.isInteger(year) || year < 1800 || year > new Date().getFullYear()) return "Enter a year between 1800 and this year.";
  }
  return null;
}
