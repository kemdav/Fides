import type { CSSProperties } from "react";

export const merchantNameTypography =
  "break-words font-display text-[clamp(24px,3.2vh,32px)] leading-[clamp(29px,4vh,38px)] tracking-tight";

export function normalizeBrandColor(value: string | null, fallback: string): string {
  const color = value?.trim();
  if (!color || !/^#(?:[a-f\d]{3}|[a-f\d]{6})$/i.test(color)) return fallback;
  return color.length === 4 ? "#" + color.slice(1).split("").map((channel) => channel.repeat(2)).join("") : color;
}

export function colorLuminance(color: string): number {
  const channels = [1, 3, 5].map((start) => {
    const value = Number.parseInt(color.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

export function contrastRatio(first: string, second: string): number {
  const a = colorLuminance(first);
  const b = colorLuminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

export function readableForeground(background: string, preferred: string): string {
  return contrastRatio(background, preferred) >= 4.5 ? preferred : colorLuminance(background) > 0.179 ? "#000000" : "#ffffff";
}

function mix(color: string, target: string, amount: number): string {
  const channel = (start: number) => {
    const from = Number.parseInt(color.slice(start, start + 2), 16);
    const to = Number.parseInt(target.slice(start, start + 2), 16);
    return Math.round(from + (to - from) * amount).toString(16).padStart(2, "0");
  };
  return `#${channel(1)}${channel(3)}${channel(5)}`;
}

/** the closest shade of `color`, moving towards black or white, that reads against every one of `against` */
export function ensureContrast(color: string, target: "#000000" | "#ffffff", against: readonly string[]): string {
  for (let step = 0; step <= 20; step += 1) {
    const shade = step === 0 ? color : mix(color, target, step / 20);
    if (against.every((other) => contrastRatio(shade, other) >= 4.5)) return shade;
  }
  return target;
}

/** the highlight sits solid behind dark text, and at 45% behind accent text (bg-sky/45) */
function readableHighlight(color: string, accent: string): string {
  for (let step = 0; step <= 20; step += 1) {
    const shade = step === 0 ? color : mix(color, "#ffffff", step / 20);
    if (contrastRatio(INK, shade) >= 4.5 && contrastRatio(accent, mix(shade, "#ffffff", 0.55)) >= 4.5) return shade;
  }
  return "#ffffff";
}

type TenantColorStyle = CSSProperties & Partial<Record<
  "--color-main" | "--color-powder" | "--color-sky" | "--color-burnt" | "--color-burnt-dark" | "--color-on-burnt" | "--accent-text",
  string
>>;

// the fixed colours of globals.css that tenant colours sit under or beside
const INK = "#09101d";
const MUTED = "#545d69";
const WHITE = "#ffffff";
const DEFAULT_ACCENT = "#c35000";

/**
 * Applies a business's colours without repainting its brand:
 * - foregrounds on accent fills use the exact configured main colour
 * - accent used as small text takes the nearest readable shade, only if the exact one fails
 * - the page keeps the main colour unless text could not be read on it
 * - highlights (selected rows, hovers) are light tints of the secondary colour
 */
export function tenantColorStyle(
  main: string | null,
  secondary: string | null,
  accent: string | null,
): TenantColorStyle {
  const mainColor = normalizeBrandColor(main, "").toLowerCase();
  const secondaryColor = normalizeBrandColor(secondary, "").toLowerCase();
  const accentColor = normalizeBrandColor(accent, "").toLowerCase();

  const page = mainColor ? ensureContrast(mainColor, "#ffffff", [MUTED]) : "";
  const accentText = accentColor ? ensureContrast(accentColor, "#000000", [WHITE, ...(page ? [page] : [])]) : "";
  const highlight = secondaryColor ? readableHighlight(secondaryColor, accentText || DEFAULT_ACCENT) : "";

  return {
    ...(mainColor ? { "--color-main": mainColor, "--color-on-burnt": "var(--color-main)" } : {}),
    ...(page ? { "--color-powder": page } : {}),
    ...(highlight ? { "--color-sky": highlight } : {}),
    ...(accentColor ? { "--color-burnt": accentColor, "--color-burnt-dark": accentColor, "--accent-text": accentText } : {}),
    ...(!mainColor && accentColor ? { "--color-on-burnt": readableForeground(accentColor, WHITE) } : {}),
  };
}

/** plain values for the website previews, which paint colours themselves */
export function brandPalette(main: string, secondary: string, accent: string) {
  const page = normalizeBrandColor(main, "#ffffeb");
  const section = normalizeBrandColor(secondary, "#add8e6");
  const fill = normalizeBrandColor(accent, DEFAULT_ACCENT);
  return {
    main: ensureContrast(page.toLowerCase(), "#ffffff", [MUTED]),
    secondary: section,
    onSecondary: readableForeground(section, INK),
    accent: fill,
    onAccent: page,
    accentText: ensureContrast(fill.toLowerCase(), "#000000", [WHITE]),
  };
}
