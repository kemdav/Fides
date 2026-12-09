export type DeviceInfo = { label: string; mobile: boolean };

// order matters: edge, opera and samsung browsers also say "chrome", chrome also says "safari"
const BROWSERS: readonly (readonly [RegExp, string])[] = [
  [/edg(e|a|ios)?\//i, "Edge"],
  [/opr\/|opera/i, "Opera"],
  [/samsungbrowser/i, "Samsung Internet"],
  [/firefox|fxios/i, "Firefox"],
  [/chrome|crios|chromium/i, "Chrome"],
  [/safari/i, "Safari"],
];

// iphone and ipad say "like mac os x", android says "linux", so the specific ones come first
const SYSTEMS: readonly (readonly [RegExp, string])[] = [
  [/iphone|ipad|ipod/i, "iOS"],
  [/android/i, "Android"],
  [/windows/i, "Windows"],
  [/cros/i, "ChromeOS"],
  [/mac os x|macintosh/i, "macOS"],
  [/linux|x11/i, "Linux"],
];

/** a short, readable name for a sign-in from its user agent, e.g. "Chrome on Windows" */
export function describeDevice(userAgent: string | null | undefined): DeviceInfo {
  const agent = userAgent?.trim() ?? "";
  const browser = BROWSERS.find(([pattern]) => pattern.test(agent))?.[1];
  const system = SYSTEMS.find(([pattern]) => pattern.test(agent))?.[1];
  const mobile = /iphone|ipod|android.+mobile|mobile/i.test(agent);
  if (browser && system) return { label: `${browser} on ${system}`, mobile };
  return { label: browser ?? system ?? "Unknown device", mobile };
}
