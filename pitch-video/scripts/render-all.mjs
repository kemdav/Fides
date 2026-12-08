import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

const CLIPS = [
  "Clip01-ProblemChaos",
  "Clip02-FidesReveal",
  "Clip03-MobileBookingShowcase",
  "Clip04-PhoneToDashboardHandoff",
  "Clip05-DashboardFeatureTour",
  "Clip06-InvestorScalePricing",
  "Clip07-EndCard",
];

mkdirSync(resolve("out"), { recursive: true });

for (const id of CLIPS) {
  const outPath = `out/${id}.mp4`;
  console.log(`\nRendering ${id} -> ${outPath}`);
  execFileSync("npx", ["remotion", "render", "src/index.ts", id, outPath], {
    stdio: "inherit",
    shell: process.platform === "win32",
  });
}

console.log("\nAll 7 standalone clips rendered to pitch-video/out/");
