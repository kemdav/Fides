import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { brandPalette, contrastRatio, tenantColorStyle } from "../brand-colors.ts";

const INK = "#09101d";
const MUTED = "#545d69";

function reads(foreground: string | undefined, background: string | undefined, what: string) {
  assert.ok(foreground && background, `${what}: colour missing`);
  assert.ok(contrastRatio(foreground, background) >= 4.5, `${what}: ${foreground} on ${background}`);
}

/** the highlight at 45% over white, as bg-sky/45 draws it */
function tint(color: string): string {
  const channel = (start: number) => Math.round(Number.parseInt(color.slice(start, start + 2), 16) * 0.45 + 255 * 0.55).toString(16).padStart(2, "0");
  return `#${channel(1)}${channel(3)}${channel(5)}`;
}

const cases: [string, string, string, string][] = [
  ["near-black secondary with orange accent", "#fbf8f3", "#231f1a", "#c96e4b"],
  ["dark page", "#1c1c1c", "#333333", "#ff8800"],
  ["pale everything", "#ffffff", "#fffbe6", "#ffee55"],
  ["saturated everything", "#ff0000", "#0000ff", "#00ff00"],
];

describe("brand colours are kept and text stays readable", () => {
  for (const [name, main, secondary, accent] of cases) {
    it(name, () => {
      const style = tenantColorStyle(main, secondary, accent);
      assert.equal(style["--color-burnt"], accent, "the accent is never repainted");
      assert.equal(style["--primary"], style["--color-burnt"], "the primary token follows the tenant accent");
      assert.equal(style["--color-on-burnt"], "var(--color-main)", "accent-filled controls inherit the main colour");
      reads(style["--accent-text"], "#ffffff", "accent text on white");
      reads(style["--accent-text"], style["--color-powder"], "accent text on the page");
      reads(MUTED, style["--color-powder"], "grey text on the page");
      reads(INK, style["--color-sky"], "dark text on a highlight");
      reads(style["--accent-text"], tint(style["--color-sky"] ?? ""), "accent text on a selected row");
      reads(style["--accent-text"], style["--color-brand-tint"], "accent text in the unread badge");
      reads(style["--brand-focus"], style["--color-auth-sky"], "focus ring on the auth gradient");
      reads(style["--accent-text"], style["--color-auth-cream"], "accent text on the auth gradient");
      const hover = style["--color-burnt-dark"];
      assert.ok(hover);
      assert.ok(contrastRatio(main, hover) >= contrastRatio(main, accent), "hover preserves or improves contrast with the configured main colour");

      const palette = brandPalette(main, secondary, accent);
      assert.deepEqual([palette.accent, palette.secondary], [accent, secondary], "previews show the chosen colours");
      assert.equal(style["--color-main"], main);
      assert.equal(palette.onAccent, main, "preview button labels use the selected main colour");
      reads(palette.onSecondary, palette.secondary, "preview section heading");
    });
  }

  it("leaves colours that already work exactly as chosen", () => {
    const style = tenantColorStyle("#ffffeb", "#add8e6", "#994000");
    assert.deepEqual([style["--color-powder"], style["--color-sky"], style["--color-burnt"], style["--accent-text"]], ["#ffffeb", "#add8e6", "#994000", "#994000"]);
  });

  it("keeps the configured main colour on filled buttons even when the page background is lightened", () => {
    const style = tenantColorStyle("#202030", null, "#ff8800");
    assert.notEqual(style["--color-powder"], "#202030");
    assert.equal(style["--color-main"], "#202030");
    assert.equal(brandPalette("#202030", "#add8e6", "#ff8800").onAccent, "#202030");
  });

  it("changes nothing when a business has no colours", () => {
    assert.deepEqual(tenantColorStyle(null, "", "not-a-colour"), {});
  });

  it("updates derived surfaces when any brand channel changes", () => {
    const original = tenantColorStyle("#ffffeb", "#add8e6", "#c35000");
    const changed = tenantColorStyle("#eff7e8", "#79b48b", "#483091");
    for (const token of ["--color-brand-tint", "--color-selected", "--color-sky-deep", "--color-auth-sky", "--color-auth-cream", "--brand-focus"] as const) {
      assert.notEqual(changed[token], original[token], token);
    }
  });
});
