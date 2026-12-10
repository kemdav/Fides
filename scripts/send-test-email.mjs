// Sends one test email through Resend using the values in .env.local.
//   npm run --silent email:test                 -> sends to delivered@resend.dev
//   npm run --silent email:test -- you@mail.com  -> sends to that address
import { config } from "dotenv";
import { Resend } from "resend";
import { logError, logInfo } from "../src/lib/log.ts";

config({ path: [".env.local", ".env"], quiet: true });

const apiKey = process.env.RESEND_API_KEY;
if (!apiKey || /^re_x+$/i.test(apiKey)) {
  logError("cli.email-test.resend-key-missing");
  process.exit(1);
}

const name = process.env.MAIL_FROM_NAME || "Fides";
const sender = process.env.MAIL_FROM_EMAIL || "onboarding@resend.dev";
const to = process.argv[2] || "delivered@resend.dev";

try {
  const resend = new Resend(apiKey);
  const { error } = await resend.emails.send({
    from: `${name} <${sender}>`,
    to: [to],
    subject: "Fides test email",
    html: "<p>It works! Fides can send email through Resend.</p>",
  });
  if (error) throw error;
  logInfo("cli.email-test.sent");
} catch (error) {
  logError("cli.email-test.send-failed", error);
  process.exitCode = 1;
}
