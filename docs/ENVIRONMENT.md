# Environment variables

Part of the [architecture guide](ARCHITECTURE.md) set (configuration rules are in section 6.4).

Copy `.env.example` to `.env.local` and fill it in. Never commit `.env.local`.
Restart `npm run dev` after any change.

| Variable | Required | What it is |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | yes | Public URL of the app. Used in emails (login link) and SEO. |
| `NEXT_PUBLIC_PLATFORM_DOMAIN` | yes | Domain businesses get subdomains of (`<slug>.fides.app`). `localhost:3000` locally, which makes `<slug>.localhost:3000` work. |
| `NEXT_PUBLIC_PLATFORM_IP` | production | The A record address shown to businesses connecting a root custom domain, and checked by the DNS check. |
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase API URL. `http://127.0.0.1:55421` for the local stack (see `supabase/config.toml`). |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | yes | Supabase anon/publishable key. |
| `SUPABASE_SECRET_KEY` | yes (server) | Service-role key. Server only, never expose it to the browser. |
| `REDIS_URL` | production | Redis connection for rate limiting (below). |
| `SENTRY_DSN`, `ERROR_TRACKING_ENVIRONMENT` | for error tracking | Server-side Sentry SaaS project DSN and `staging` or `production`. See the [operations runbook](OPERATIONS.md#error-tracking-and-uptime). |
| `MAIL_TRANSPORT`, `SMTP_*`, `MAIL_FROM_*` | for email | Transactional email. See the email section in the README. |
| `CRON_SECRET` | production | At least 16 characters. `GET /api/cron/mail` with `Authorization: Bearer <CRON_SECRET>` sends queued billing and notification email and deletes uploads that were never sent. Without it the route answers 404, and mail is sent only right after the action that caused it. See [Mail scheduler](#mail-scheduler). |
| `RESEND_API_KEY` | optional | Only if you switch the mailer to Resend. |
| `GEMINI_API_KEY`, `GEMINI_MODEL`, `AI_CONCIERGE_TIMEOUT_MS` | optional | AI concierge. |

## Business addresses

Every business is served at three kinds of address, all by the same pages:

- `fides.app/<slug>`: always works, and is what emails and the auth callback use.
- `<slug>.fides.app`: the proxy (`src/proxy.ts`, `lib/supabase/middleware.ts`) rewrites `/services` to `/<slug>/services`. Links that already start with `/<slug>` keep working.
- A verified custom domain (`www.yourbusiness.com`): looked up with `tenant_slug_for_domain`, cached for a minute per server. Only a domain whose DNS check passed, on an active or suspended business whose plan includes custom domains, resolves. Verified domains are checked again once a day (`recheck-custom-domains` in `pg_cron` wakes `/api/cron/mail`, so it needs the [mail scheduler](#mail-scheduler) secrets); a domain whose records have been gone for three days goes back to pending and stops routing.

On a business address, `/api`, `/auth` and `/_next` are shared, and platform pages (`/admin`, `/privacy`, `/staff-access` and the like) redirect to `NEXT_PUBLIC_SITE_URL`. Sign-in cookies belong to the address they were set on, so signing in at `bella-vita.fides.app` does not sign you in at `fides.app`.

Hosting (see H10 in KNOWN-ISSUES): add `*.fides.app` to the Vercel project, point `domains.fides.app` at Vercel, and add each verified custom domain to the project so it gets a certificate.

Unknown pages and unpublished websites under a business answer a real 404. `src/lib/tenant/business-routes.ts` lists the public pages; a test fails if a new page folder is missing from it.

Locally, open `http://bella-vita.localhost:3000`. To try a custom domain, set one as verified in the local database and start Chrome with `--host-resolver-rules="MAP www.yourbusiness.test 127.0.0.1"`.

## Mail scheduler

The database calls the mail route every 5 minutes, and only when email is waiting or an upload was left unsent for 24 hours. It is free: `pg_cron` and `pg_net` come with Supabase.
Run this once per database, in the SQL editor, with the same secret the app has:

```sql
select vault.create_secret('https://<your-site>/api/cron/mail', 'mail_sender_url');
select vault.create_secret('<CRON_SECRET>', 'mail_sender_secret');
```

Locally the address is `http://host.docker.internal:3000/api/cron/mail`, and `CRON_SECRET` goes in `.env.local`. Redo both after `supabase db reset`.
To check it, look at `cron.job_run_details` and `net._http_response`.

## Admin accounts

Platform admins are ordinary Supabase Auth accounts that also have an active row in `public.platform_admins`.
Only the server can write that table. Platform admin authentication uses the same Supabase URL and public key as other sign-ins. Admin server operations use the Supabase secret key, which also serves as a fallback signing key for recovery passes.

Production Node.js startup requires `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or the legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY`), `SUPABASE_SECRET_KEY` (or the legacy `SUPABASE_SERVICE_ROLE_KEY`), and `REDIS_URL`. Set the public variables at build time so Next.js can inline them. The startup check validates configuration without connecting to Supabase or Redis. Before release, verify that a provisioned admin can sign in against the target database.

- **Local:** `supabase db reset` seeds `admin@fides.app`; the password is the seed password in `supabase/seed.sql`.
- **Hosted:** apply the migrations, point `.env.local` at that project, then run
  `npm run --silent admin:create -- --email you@example.com --name "Your Name"`. Run creation in a private interactive terminal. The one-time password is shown there only and is excluded from structured diagnostics. The silent npm flag keeps command arguments out of npm's banner.
- **Turn one off:** `npm run --silent admin:create -- --email you@example.com --disable`. It takes effect on their next request.
- The script refuses to promote an existing account, so a merchant login can never become an admin by accident.

Admins sign in at `/admin/login`. A business sign-in page (`/[slug]/login`) rejects them. A browser holds one Supabase session at a time, so
signing in as an admin signs that browser out of a merchant account.

## Redis (rate limiting)

Login, admin login, password reset, staff access and email verification, customer invitations, registration codes and submissions, staged uploads, slug checks, storefront APIs, and both contact forms use the shared limiter in `src/lib/rate-limit.ts`. The liveness probe stays independent of Redis.

- **Local:** `docker compose up -d redis` starts Redis on loopback port **6380**.
  Set `REDIS_URL=redis://localhost:6380`.
- **No `REDIS_URL`:** limits fall back to an in-memory counter. Fine for a single dev server, but it resets on restart
  and is not shared between server instances.
- **Redis down:** the app logs one warning and falls back to the in-memory counter instead of failing requests.
- **Production:** set `REDIS_URL` before starting Next.js. Use a managed Redis and `rediss://` for TLS. The Node.js server validates the setting at startup.
  Counters use the `fides:rl:` prefix and expire automatically. Redis keys use hashed client identifiers.

## Local Supabase

`supabase start` then `supabase db reset` applies every migration and the seed. Seed logins:

| Who | Login | Password |
| --- | --- | --- |
| Bella Vita owner | `owner@bellavita.com` | `Password123!` |
| Bella Vita customer | `bea.flores@example.com` | `Password123!` |
| Platform administrator | `admin@fides.app` | `Password123!` |
| Second administrator | `ops@fides.app` | `Password123!` |
| Demo business owners | for example `katrina@luminailbar.ph`, `imelda@sunrisewellness.ph` | `Password123!` |

The seed also adds sixteen demo businesses in every state an administrator meets: active, renewing, overdue, restricted, suspended, cancelling, in a trial, pending, awaiting changes and rejected, with billing history, payments waiting for review, support messages and an audit trail. To open their uploaded documents in the verification screen, run `npm run seed:documents` once after a reset. It uploads a placeholder PDF for each.

Local-only passwords. Never reuse them anywhere real.
