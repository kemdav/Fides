import type { ColorPreset } from "@/components/ui/color-picker-field";
import type { ColorType } from "./types";

export const WEBSITE_COLOR_PRESETS: Record<ColorType, { presets: ColorPreset[] }> = {
  main: {
    presets: [
      { name: "Powder white", hex: "#FFFFEB" },
      { name: "Pure white", hex: "#FFFFFF" },
      { name: "Warm ivory", hex: "#FDFBF7" },
      { name: "Cool white", hex: "#F8FAFC" },
    ],
  },
  secondary: {
    presets: [
      { name: "Light blue", hex: "#ADD8E6" },
      { name: "Soft sage", hex: "#D1E2D3" },
      { name: "Warm sand", hex: "#F2E8DC" },
      { name: "Soft rose", hex: "#FADCD9" },
    ],
  },
  accent: {
    presets: [
      { name: "Burnt orange", hex: "#CC5000" },
      { name: "Royal blue", hex: "#2E5BFF" },
      { name: "Deep teal", hex: "#0D6E6E" },
      { name: "Berry", hex: "#8B1E3F" },
    ],
  },
};
