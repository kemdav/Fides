import { defineConfig, devices } from "@playwright/test";

// same values the app reads. CI writes this file from `supabase status`
try {
  process.loadEnvFile(".env.local");
} catch {
  // CI may pass the values as plain environment variables instead
}

const port = Number(process.env.E2E_PORT ?? 3000);
const ci = Boolean(process.env.CI);

export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/global-setup.ts",
  globalTeardown: "./e2e/global-teardown.ts",
  // the tests share the disposable E2E fixture business and the sign-in rate limit, so they run one at a time
  fullyParallel: false,
  workers: 1,
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: ci ? [["github"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: `http://localhost:${port}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      // PLAYWRIGHT_CHANNEL=chrome uses the installed Chrome instead of downloading a browser
      use: { ...devices["Desktop Chrome"], channel: process.env.PLAYWRIGHT_CHANNEL || undefined },
    },
  ],
  webServer: {
    // run `npm run build` first. a server already on the port is reused outside CI
    command: `npm run start -- --port ${port}`,
    url: `http://localhost:${port}/`,
    reuseExistingServer: !ci,
    timeout: 120_000,
    // mail goes to the local Supabase inbox, never a real provider, even when .env.local has one
    env: {
      MAIL_TRANSPORT: "smtp",
      SMTP_HOST: "127.0.0.1",
      SMTP_PORT: process.env.E2E_SMTP_PORT ?? "55425",
      SMTP_SECURE: "false",
      SMTP_USER: "",
      SMTP_PASS: "",
      RESEND_API_KEY: "",
      FIDES_EMAIL_FUNCTION_SECRET: "",
      MAIL_FROM_EMAIL: "e2e@fides.test",
    },
  },
});
