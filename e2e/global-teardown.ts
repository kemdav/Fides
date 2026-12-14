import { teardownE2eFixture } from "./support/data";

// same values the app reads; CI passes them directly in the environment
try {
  process.loadEnvFile(".env.local");
} catch {
  // CI may pass the values as plain environment variables instead
}

export default async function globalTeardown(): Promise<void> {
  await teardownE2eFixture();
}
