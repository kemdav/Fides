import type { CSSProperties } from "react";

export const STOREFRONT_GOOGLE_FONTS_HREF =
  "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600;700&family=DM+Serif+Display&family=Inter:wght@400;500;600;700&family=Lora:wght@500;600;700&family=Montserrat:wght@400;500;600;700&family=Mulish:wght@400;500;600;700&family=Ovo&family=Playfair+Display:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Source+Sans+3:wght@400;500;600;700&display=swap";

const TYPOGRAPHY_FONT_MAP: Record<string, { display: string; body: string }> = {
  "Ovo + Mulish": {
    display: "'Ovo', Georgia, serif",
    body: "'Mulish', system-ui, sans-serif",
  },
  "Playfair + Inter": {
    display: "'Playfair Display', Georgia, serif",
    body: "'Inter', system-ui, sans-serif",
  },
  "Cormorant + Plus Jakarta Sans": {
    display: "'Cormorant Garamond', Georgia, serif",
    body: "'Plus Jakarta Sans', system-ui, sans-serif",
  },
  "DM Serif + Montserrat": {
    display: "'DM Serif Display', Georgia, serif",
    body: "'Montserrat', system-ui, sans-serif",
  },
  "Lora + Source Sans 3": {
    display: "'Lora', Georgia, serif",
    body: "'Source Sans 3', system-ui, sans-serif",
  },
};

export function getStorefrontTypographyStyle(typography?: string | null): CSSProperties {
  const fonts = (typography && TYPOGRAPHY_FONT_MAP[typography]) || TYPOGRAPHY_FONT_MAP["Ovo + Mulish"];
  return {
    "--font-display": fonts.display,
    "--font-ovo": fonts.display,
    "--font-sans": fonts.body,
    "--font-mulish": fonts.body,
    fontFamily: fonts.body,
  } as CSSProperties;
}

export function getBrandBadgeStyle(
  mainColor: string | null | undefined,
  accentColor: string | null | undefined,
  typography?: string | null,
): CSSProperties {
  const bg = normalizeBrandColor(mainColor ?? null, DEFAULT_BRAND_COLORS.mainColor);
  const accent = normalizeBrandColor(accentColor ?? null, DEFAULT_BRAND_COLORS.accentColor);
  const fg = contrastRatio(bg, accent) >= 4.5 ? accent : readableForeground(bg, "#09101d");
  return {
    ...getStorefrontTypographyStyle(typography),
    backgroundColor: bg,
    color: fg,
  };
}

export const merchantNameTypography =
  "break-words font-display text-[clamp(24px,3.2vh,32px)] leading-[clamp(29px,4vh,38px)] tracking-tight";

export const DEFAULT_BRAND_COLORS = {
  mainColor: "#FFFFEB",
  secondaryColor: "#ADD8E6",
  accentColor: "#C35000",
};

export type EditableBrandColors = typeof DEFAULT_BRAND_COLORS;
export type BrandColors = { [Color in keyof EditableBrandColors]: string | null };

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
  "--color-main" | "--color-powder" | "--color-sky" | "--color-burnt" | "--primary" | "--color-burnt-dark" | "--color-on-burnt" | "--accent-text" |
  "--color-brand-secondary" | "--color-brand-tint" | "--color-selected" | "--color-sky-deep" | "--color-auth-sky" | "--color-auth-cream" | "--brand-focus",
  string
>>;

// the fixed colours of globals.css that tenant colours sit under or beside
const INK = "#09101d";
const MUTED = "#545d69";
const WHITE = "#ffffff";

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
  const mainColor = normalizeBrandColor(main, "");
  const secondaryColor = normalizeBrandColor(secondary, "");
  const accentColor = normalizeBrandColor(accent, "");
  if (!mainColor && !secondaryColor && !accentColor) return {};

  const page = ensureContrast((mainColor || DEFAULT_BRAND_COLORS.mainColor).toLowerCase(), WHITE, [MUTED]);
  const secondaryFill = (secondaryColor || DEFAULT_BRAND_COLORS.secondaryColor).toLowerCase();
  const accentFill = (accentColor || DEFAULT_BRAND_COLORS.accentColor).toLowerCase();
  const accentTint = mix(accentFill, WHITE, 0.88);
  const authSecondary = mix(secondaryFill, WHITE, 0.72);
  const authPrimary = mix(page, WHITE, 0.3);
  const accentText = ensureContrast(accentFill, "#000000", [WHITE, page, accentTint, authSecondary, authPrimary]);
  const highlight = readableHighlight(secondaryFill, accentText);
  const onAccent = mainColor || readableForeground(accentFill, page);
  const hover = mix(accentFill, colorLuminance(onAccent) > colorLuminance(accentFill) ? "#000000" : WHITE, 0.15);

  return {
    "--color-main": mainColor || DEFAULT_BRAND_COLORS.mainColor,
    "--color-powder": page,
    "--color-sky": highlight,
    "--color-brand-secondary": secondaryFill,
    "--color-burnt": accentFill,
    "--primary": accentFill,
    "--color-burnt-dark": hover,
    "--color-on-burnt": mainColor ? "var(--color-main)" : onAccent,
    "--accent-text": accentText,
    "--color-brand-tint": accentTint,
    "--color-selected": mix(highlight, WHITE, 0.55),
    "--color-sky-deep": mix(secondaryFill, "#000000", 0.2),
    "--color-auth-sky": authSecondary,
    "--color-auth-cream": authPrimary,
    "--brand-focus": accentText,
  };
}

/** plain values for the website previews, which paint colours themselves */
export function brandPalette(main: string, secondary: string, accent: string) {
  const page = normalizeBrandColor(main, DEFAULT_BRAND_COLORS.mainColor);
  const section = normalizeBrandColor(secondary, DEFAULT_BRAND_COLORS.secondaryColor);
  const fill = normalizeBrandColor(accent, DEFAULT_BRAND_COLORS.accentColor);
  return {
    main: ensureContrast(page.toLowerCase(), "#ffffff", [MUTED]),
    secondary: section,
    onSecondary: readableForeground(section, INK),
    accent: fill,
    onAccent: page,
    accentText: ensureContrast(fill.toLowerCase(), "#000000", [WHITE]),
  };
}
