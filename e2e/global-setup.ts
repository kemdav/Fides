import { setupE2eFixture } from "./support/data";

// same values the app reads; CI passes them directly in the environment
try {
  process.loadEnvFile(".env.local");
} catch {
  // CI may pass the values as plain environment variables instead
}

export default async function globalSetup(): Promise<void> {
  await setupE2eFixture();
}
