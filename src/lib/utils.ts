/** A single class value accepted by {@link cn}. */
export type ClassValue =
  | string
  | number
  | null
  | undefined
  | false
  | ClassValue[]
  | Record<string, boolean | null | undefined>;

/**
 * Minimal, dependency-free class name joiner.
 *
 * Kept intentionally small so the UI primitives stay unopinionated; swap for
 * `clsx` + `tailwind-merge` later if conflict resolution is required.
 */
export function cn(...inputs: ClassValue[]): string {
  const classes: string[] = [];

  for (const input of inputs) {
    if (!input) continue;

    if (typeof input === "string" || typeof input === "number") {
      classes.push(String(input));
      continue;
    }

    if (Array.isArray(input)) {
      const nested = cn(...input);
      if (nested) classes.push(nested);
      continue;
    }

    for (const [key, value] of Object.entries(input)) {
      if (value) classes.push(key);
    }
  }

  return classes.join(" ");
}

export function getInitials(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase();
}

export function getStorefrontInitials(name: string): string {
  const trimmed = name.trim();
  return /\s/.test(trimmed) ? getInitials(trimmed) : trimmed.slice(0, 2).toUpperCase();
}
