// usage: npm run --silent admin:create -- --email you@example.com --name "Your Name"
//        npm run --silent admin:create -- --email you@example.com --disable
// creates a platform admin in Supabase Auth and prints a one-time password.
// it never promotes an existing account, so a merchant login can't become an admin by accident.
import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { config } from "dotenv";
import { logError, logInfo } from "../src/lib/log.ts";

config({ path: ".env.local", quiet: true });

const args = process.argv.slice(2);
const option = (name) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : undefined;
};
const stop = (event, error) => {
  logError(event, error);
  process.exit(1);
};

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !secret) stop("cli.admin.supabase-config-missing");

const email = option("email")?.trim().toLowerCase();
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) stop("cli.admin.invalid-email");

async function disable(supabase) {
  const { data: profile, error: profileError } = await supabase.from("profiles").select("id").eq("email", email).maybeSingle();
  if (profileError) stop("cli.admin.profile-lookup-failed", profileError);
  if (!profile) stop("cli.admin.account-not-found");
  const { data, error } = await supabase.from("platform_admins").update({ active: false }).eq("user_id", profile.id).select("user_id");
  if (error) stop("cli.admin.disable-failed", error);
  if (!data.length) stop("cli.admin.account-is-not-admin");
  logInfo("cli.admin.disabled");
}

async function create(supabase) {
  const name = option("name")?.trim();
  if (!name) stop("cli.admin.name-missing");
  if (!process.stdout.isTTY || process.env.CI) stop("cli.admin.interactive-terminal-required");

  const password = randomBytes(15).toString("base64url");
  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { role: "admin" },
    user_metadata: { full_name: name },
  });
  if (error) stop("cli.admin.account-create-failed", error);

  const { error: adminError } = await supabase.from("platform_admins").insert({ user_id: data.user.id, display_name: name });
  if (adminError) {
    logError("cli.admin.registration-failed", adminError);
    const { error: cleanupError } = await supabase.auth.admin.deleteUser(data.user.id);
    if (cleanupError) stop("cli.admin.account-cleanup-failed", cleanupError);
    process.exitCode = 1;
    return;
  }

  logInfo("cli.admin.created");
  // show the generated credential only as an interactive command result
  process.stdout.write(`One-time password for /admin/login: ${password}\n`);
}

// no process.exit on success: exiting while sockets are open crashes node on windows
try {
  const supabase = createClient(url, secret, { auth: { autoRefreshToken: false, persistSession: false } });
  await (args.includes("--disable") ? disable(supabase) : create(supabase));
} catch (error) {
  logError("cli.admin.unexpected-failure", error);
  process.exitCode = 1;
}
