// Checks everything the email features depend on and tells you what is still missing.
//   npm run --silent email:check                 -> read-only checks
//   npm run --silent email:check -- you@mail.com  -> also sends one test email
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { Resend } from "resend";
import { logError, logInfo, logWarn } from "../src/lib/log.ts";

config({ path: [".env.local", ".env"], quiet: true });

const TEST_SENDER = "onboarding@resend.dev";
const bad = (event, error) => {
  logError(event, error);
  failures++;
};
let failures = 0;
const placeholder = (v) => !v || /<[^<>]+>/.test(v) || /^re_x+$/i.test(v.trim());

try {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = placeholder(process.env.MAIL_FROM_EMAIL) ? undefined : process.env.MAIL_FROM_EMAIL.trim();
  const fromName = process.env.MAIL_FROM_NAME || "Fides";
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  const testRecipient = placeholder(process.env.MAIL_TEST_RECIPIENT) ? undefined : process.env.MAIL_TEST_RECIPIENT.trim();
  const sender = fromEmail ?? TEST_SENDER;
  const usingTestSender = sender.toLowerCase() === TEST_SENDER;

  if (placeholder(apiKey)) bad("cli.email-check.resend-key-missing");
  else logInfo("cli.email-check.resend-key-configured");
  if (placeholder(supabaseUrl)) bad("cli.email-check.supabase-url-missing");
  else logInfo("cli.email-check.supabase-url-configured");
  if (placeholder(secretKey)) bad("cli.email-check.supabase-key-missing");
  else logInfo("cli.email-check.supabase-key-configured");
  if (usingTestSender) {
    logWarn("cli.email-check.resend-test-sender");
    if (testRecipient) logInfo("cli.email-check.test-redirect-configured");
    else logWarn("cli.email-check.test-redirect-missing");
  } else {
    logInfo("cli.email-check.custom-sender-configured");
  }
  if (/localhost|127\.0\.0\.1/.test(siteUrl)) logWarn("cli.email-check.public-site-url-required");
  else logInfo("cli.email-check.site-url-configured");

  const smtpUser = placeholder(process.env.SMTP_USER) ? undefined : process.env.SMTP_USER;
  const smtpPass = placeholder(process.env.SMTP_PASS) ? undefined : process.env.SMTP_PASS.replace(/\s+/g, "");
  if (process.env.MAIL_TRANSPORT === "smtp" && !placeholder(process.env.SMTP_HOST) && smtpUser && smtpPass) {
    const { default: nodemailer } = await import("nodemailer");
    try {
      await nodemailer.createTransport({ host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || 587), secure: process.env.SMTP_SECURE === "true", auth: { user: smtpUser, pass: smtpPass } }).verify();
      logInfo("cli.email-check.smtp-verified");
      if (fromEmail && fromEmail.toLowerCase() !== smtpUser.toLowerCase()) logWarn("cli.email-check.smtp-sender-mismatch");
    } catch (error) { bad("cli.email-check.smtp-verification-failed", error); }
  } else if (process.env.MAIL_TRANSPORT === "smtp") bad("cli.email-check.smtp-config-missing");
  else logInfo("cli.email-check.smtp-skipped");

  const resend = placeholder(apiKey) || process.env.MAIL_TRANSPORT === "smtp" ? null : new Resend(apiKey);
  if (!resend) logInfo("cli.email-check.resend-skipped");
  if (resend) {
    const { data, error } = await resend.domains.list();
    if (error) {
      // A "sending access only" key cannot list domains; that is fine.
      if (/restricted|only send/i.test(error.message)) logWarn("cli.email-check.resend-send-only-key");
      else bad("cli.email-check.resend-domains-failed", error);
    } else {
      const domains = data?.data ?? [];
      if (!usingTestSender) {
        const domain = sender.split("@")[1]?.toLowerCase();
        const match = domains.find((d) => d.name.toLowerCase() === domain);
        if (!match) bad("cli.email-check.resend-domain-missing");
        else if (match.status !== "verified") bad("cli.email-check.resend-domain-unverified");
        else logInfo("cli.email-check.resend-domain-verified");
      } else {
        if (domains.some((entry) => entry.status === "verified")) logWarn("cli.email-check.verified-domain-available");
        else logWarn("cli.email-check.no-verified-domain");
      }
    }
  }

  if (!placeholder(supabaseUrl) && !placeholder(secretKey)) {
    const db = createClient(supabaseUrl, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
    for (const table of ["account_applications", "application_documents", "password_reset_codes"]) {
      const { error } = await db.from(table).select("*", { head: true, count: "exact" }).limit(1);
      if (error) bad(`cli.email-check.supabase-table-unavailable.${table}`, error);
      else logInfo(`cli.email-check.supabase-table-available.${table}`);
    }
  }

  const target = process.argv[2];
  if (target && resend) {
    const to = usingTestSender && testRecipient ? testRecipient : target;
    const { error } = await resend.emails.send({
      from: `${fromName} <${sender}>`,
      to: [to],
      subject: "Fides email check",
      html: "<p>It works! Fides can send email through Resend.</p>",
    });
    if (error) bad("cli.email-check.test-send-failed", error);
    else logInfo("cli.email-check.test-sent");
  }

  logInfo(failures ? "cli.email-check.completed-with-failures" : "cli.email-check.passed");
  process.exitCode = failures ? 1 : 0;
} catch (error) {
  logError("cli.email-check.unexpected-failure", error);
  process.exitCode = 1;
}
