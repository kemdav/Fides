import { loadFont as loadMulish } from "@remotion/google-fonts/Mulish";
import { loadFont as loadOvo } from "@remotion/google-fonts/Ovo";

const ovo = loadOvo("normal", { weights: ["400"], subsets: ["latin"] });
const mulish = loadMulish("normal", {
  weights: ["400", "500", "600", "700", "800"],
  subsets: ["latin"],
});

export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;

export const FONTS = {
  display: ovo.fontFamily,
  sans: mulish.fontFamily,
} as const;

export const COLORS = {
  powder: "#ffffeb",
  cream: "#fbf8f3",
  white: "#ffffff",
  burnt: "#c35000",
  burntDark: "#994000",
  burntSoft: "rgba(195, 80, 0, 0.10)",
  burntBorder: "rgba(195, 80, 0, 0.28)",
  ink: "#09101d",
  body: "#2c3a4b",
  muted: "#545d69",
  line: "#dadee3",
  hairline: "#ebeef2",
  mist: "#f4f6f9",
  sand: "#faecd3",
  blush: "#faece3",
  sky: "#add8e6",
  success: "#15803d",
  successWash: "#f0fdf4",
  danger: "#dc2626",
  dangerBg: "#fef2f2",
  warnBg: "#fef9c3",
  warnFg: "#715a00",
} as const;

export type ClipProps = {
  showLabels?: boolean;
  showSubtitles?: boolean;
  withAudio?: boolean;
  bgmFile?: string;
};

export const CLIP_DURATIONS = {
  clip01: 705,
  clip02: 510,
  clip03: 1035,
  clip04: 225,
  clip05: 780,
  clip06: 735,
  clip07: 450,
} as const;

export const TRANSITION_FRAMES = 15;
