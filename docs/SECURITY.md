# Security notes

What protects the app today, and what to remember when adding features.
How the layers fit together (entry, DTO, guard, service, queries, database) is in [ARCHITECTURE](ARCHITECTURE.md).

## Access layers

| Layer | Where | Notes |
| --- | --- | --- |
| Paged list views and reports | `customer_registry`, `appointment_list`, `report_ledger`, `report_summary()` | `security_invoker`, so the signed-in user's row policies apply. Not granted to `anon`. Staff are limited to their own appointments by the service; reports are for owners and admins (`features/reports/access.ts`). |
| Row Level Security | every table in `public` | Always on. Tables only the server uses (`account_applications`, `application_identities`, `application_businesses`, `admin_activity_log`, the `admin_review_list` and `admin_tenant_list` views, `subscription_plans`, `password_reset_codes`, `rejected_accounts`) have no client grants, apart from an applicant looking up their own application id. |
| Tenant access checks | `src/lib/merchant/access.ts` (`resolveTenantAccess`) | Server actions must call this instead of trusting a `tenantId` sent by the browser. It only accepts a tenant the signed-in user is an owner/admin/receptionist/staff member of. |
| Walk-in RPC guard | `public.assert_tenant_operator` (migration `rpc_tenant_guard`) | `create_walkin_appointment_safe` and `convert_waitlist_entry_to_appointment` call it first. It lets in the service role, platform admins and operators of that tenant, and rejects everyone else including requests with no session. |
| Notifications | `public.notifications`, `features/user-notifications` | Only database triggers and the reminder job write them. A person reads and marks their own, and only while they still belong to that business: not even an owner reads a colleague's. Clients can change `read_at` and nothing else. Each person edits only their own settings. The email queue is server only, stores no address, and is sent with the service role. The scheduler reads its address and secret from Vault. The unsubscribe link in an email carries a random token that needs no sign-in and can only switch that person's email off for one topic; opening it changes nothing until confirmed, and both routes are rate limited. Anyone the email is forwarded to can use it. |
| Customer self-service | `features/customer-appointments`, `appointment_manage_links` | A signed-in customer can only read and change their own bookings. The email link is a random secret per booking that only the server can read; it opens that one booking inside that business, the page is not indexed and sends no referrer, and changes are rate limited. The database applies the same time limits to both. The email link stays open while the website is offline, and only it: new bookings stay closed, and a suspended business blocks changes. |
| Customer payments | `customer_payments(p_tenant_id)` | Customers have no row policy on `payments`. This `SECURITY DEFINER` function returns the caller's own payments in one business with a fixed column list, so merchant notes, refund and void reasons and who recorded a payment stay hidden. Not granted to `anon`. |
| Customer sign-up | `features/customer-signup` | The email is proved with a six-digit code before any account or customer record is touched. Asking for a code answers the same whether or not the address has an account. An existing account is only added to a business with its current password. |
| Public booking and guest email | `create_public_booking`, `features/user-notifications` | Visitors book without an account; only the server can call the function, and the action is validated and rate limited by visitor and by email address. A returning guest is matched by email only. The check-in code is the appointment id, works once, and only for a confirmed booking. Anyone the email is forwarded to can show it, so the desk sees the customer's name before confirming. |
| Storefront inquiries | `features/inquiries` | Browsers cannot insert. The server finds the open business from its address, checks the input and writes with the server key after the honeypot and rate limit. |
| Customer invitations | `acceptCustomerInviteAction`, `features/customer-invites` | An invitation never changes the password or role of an existing account: that person enters their current password and the account is only linked. |
| Payment records | `public.payments` | Clients can only read. `app/actions/payments.ts` checks membership and role, then writes with the server key. |
| Admin decisions | `approve_application`, `reject_application`, `set_account_access` | One transaction each. Only the server can execute them, after the admin guard. |
| Suspended businesses | `block_suspended_tenant_writes` trigger, `lib/merchant/tenant-status.ts` | The database refuses writes from signed-in users. Actions that write with the server key must call `isTenantOpen` first. Billing tables stay open: a suspended owner can sign in, and `SuspendedGate` limits the dashboard to the subscription page. A new table with `tenant_id` needs the trigger. |
| Plan changes | `change_tenant_plan`, `apply_due_plan_changes` | Server only. The hourly job applies `admin_scheduled_*`, which owners cannot write, and from the owner's `scheduled_tier_id` only a cheaper or equal plan, so it never grants more. The database refuses an owner scheduling a plan that is not offered. |
| Billing | `issue_invoice`, `request_reactivation`, `verify_payment`, `reject_payment`, `void_invoice`, `extend_invoice_due`, `run_billing`, `claim_mail`, `enqueue_mail`, `enqueue_billing_mail`, `queue_renewal_reminders`, `queue_trial_reminders`, `admin_invoice_list`, `admin_payment_queue` | Server only. Owners can read their invoices and submit a proof (a trigger checks the invoice and the amount) but cannot insert invoices or decide a proof. The `mail_outbox` table has row security on and no policies, so only the server reads it; `/api/cron/mail` needs the `CRON_SECRET` bearer token and is rate limited. Receipts are in the private `subscription-receipts` bucket; admins open them through short-lived signed links. |
| Support inbox | `support_messages` | Row security on, no policies, no grants for browsers. The public contact form saves through the server after the honeypot and rate limit. Only admin pages read it. A daily job deletes handled messages after 12 months and the rest after 24. |
| Plan limits | `save_plan`, `set_plan_active`, `tenant_can_book_online`, `tenant_has_feature`, limit triggers | Server only. Staff seats and online booking are refused by the database itself. |
| Branch scope | `membership_branches`, `branch_visible`, `enforce_branch_scope`, `assign_branch` | A person limited to some branches reads and writes only their rows, enforced by restrictive policies and triggers, not by the screens. A person with no rows sees every branch. |
| Inventory | `inventory_*` tables, `service_supplies`, `record_inventory_change`, `transfer_inventory` | Members can read; browsers cannot write the tables. The functions check the plan option, an owner, admin or front desk role and the branch scope (`assert_inventory_operator`), and movements are append-only. |
| Appointment balances | `sync_appointment_balance` trigger | Derived from `payments`; clients cannot set them. |
| Applicant private link | `features/application-updates`, `/application-update` | "Request changes" emails a one-time link (7 days, only its hash is stored). It can only add or replace the requested documents and the business details named in the request (the database refuses anything else). An expired link can email a new one to the address on the application. Signing in with the application's password while changes are wanted replaces the link and opens the page, without keeping a session. Server only, rate limited. |
| Business addresses | `lib/supabase/middleware.ts`, `lib/tenant/host-routing.ts`, `tenant_slug_for_domain` | The business is read from the host only; an `x-fides-tenant` header sent by a browser is dropped. Admin and other platform pages never open on a business host. A custom domain routes only after the DNS check finds this business's exact TXT token and a record pointing at Fides; a changed domain must be checked again, and one domain can be verified by one business. Fides addresses cannot be added as custom domains. |
| Public storefront APIs | `lib/storefront/public-view.ts` | `/api/storefront/[slug]`, `/api/storefront/[slug]/services` and `/api/tenant/website-settings` read with the server key but return an explicit allow list: contact details and opening hours only when the owner shows them, a custom domain only once verified, and no publishing state, file names or dates. A new column is never published unless added there. |
| Public business sites | `lib/storefront/visibility.ts` | Public access requires an active business and an explicitly published website. Storefront content pages may permit draft preview after verifying ownership with the shared tenant guard. |
| Admin portal | `src/lib/admin/access.ts`, `requireAdminPortal()` / `assertAdminAction()` | Supabase Auth session plus an active row in `platform_admins`, checked on every request. An admin who turned on two-step verification (`/admin/account`) is treated as signed out until the authenticator code is entered (assurance level `aal2` in `getAdmin`). `is_platform_admin()` reads the same table, so RLS agrees with the app. |
| Rate limiting | `src/lib/rate-limit.ts` | See `docs/ENVIRONMENT.md` for Redis. |

## Rules for new code

- Supabase grants every new table and function to `anon` and `authenticated` by default. `grant update (column)` or `revoke ... from public` does not undo that: **revoke from `anon, authenticated` first**, then grant only what is needed.
- Server-only functions: `revoke all on function ... from public, anon, authenticated`.
- Add a check to `scripts/tests/` for anything clients must not do, and run `npm run test:db` against the local stack. `tenant-isolation.test.mjs` already covers every table with a `tenant_id`, so a new table is checked without edits.
- `supabase test db` (pgTAP, `supabase/tests`) fails when a table has RLS off, a view is not `security_invoker`, a security definer function has no `search_path`, or `anon` can call a security definer function outside its allow list. Extend the allow list only after a review. CI runs both on every pull request.

- **Server actions and API routes always authenticate.** If a route is public on purpose (for example `/api/storefront/[slug]`),
  say so in a comment and return only published data.
- **Never take a tenant id from the client without `resolveTenantAccess`.** RLS is the safety net, not the first check.
- **New tables:** `ENABLE ROW LEVEL SECURITY` and write policies in the same migration.
- **New `SECURITY DEFINER` functions:** set `search_path`, call `assert_tenant_operator(p_tenant_id)` first, and
  `REVOKE ALL ... FROM PUBLIC, anon` (Supabase grants `anon` execute by default, `REVOKE ... FROM PUBLIC` alone is not enough).
- **Public forms** (anything an anonymous visitor can submit) must be rate limited with `limitByClient(...)`.
  The contact forms also carry a hidden `website` honeypot field.
- **Validate action input with a zod schema** and wrap the work in `safely` (`lib/safe-action.ts`). Never return a database message to the browser: use `dbErrorMessage` (`lib/db-errors.ts`), which passes through only what our own functions raise.
- **Do not raise `40001` for a condition a retry cannot clear.** The API layer retries it until the request times out. Use `PT409`.
- **Do not log personal data.** Use the shared logger with code-defined event names. Mail events omit recipients, subjects, and attachment names.
- **Secrets stay out of git.** Only placeholders in `.env.example`. `supabase/.temp` and `supabase/snippets` are ignored.

## Customer data requests (Data Privacy Act)

Owners and admins handle these from the customer profile, under "Data privacy". Front desk and staff cannot.

- **Access request:** "Download JSON" or "Download CSV" calls `export_customer_data`. The file holds the profile, notes, appointments with services, payments, reviews, waitlist entries and invitations. Check who is asking before sharing it, and send it only to the customer.
- **Erasure request:** "Erase personal data" calls `erase_customer_data` after the person types ERASE. It removes the name, email, phone and birthday, deletes notes and invitations, clears free text on appointments, payments, reviews and the waitlist, scrubs queued and sent emails, and unlinks the sign-in account. The customer row, appointments and payments stay, so totals, receipts and BIR records are unchanged. It is refused while the customer has upcoming appointments or waitlist entries.
- Both functions require owner or admin through `assert_tenant_manager`, run as `SECURITY DEFINER` with a fixed `search_path`, and are revoked from `anon`.
- Each request is recorded in `customer_privacy_log` (who, when, counts only, no personal data). Only owners and admins can read it.
- An erased record is final: a trigger blocks further changes and new notes.
- Notes: only the author edits a note; the author, an owner or an admin deletes it. Row level security enforces this, not just the screen.
- Erasure ledger: after each erasure the id pair is written to the private `privacy-ledger` bucket (ids only). After any database restore, run `node --env-file=.env.local scripts/replay-erasures.mjs` (dry run) then with `--apply` so erased people stay erased. Set Supabase backup retention to 30 days; the privacy policy says so.
- Customers can delete their own account from My Account (password re-check). It erases their data at every business and removes the login. Erasing from the merchant side queues the unlinked login for removal; the mail cron (`CRON_SECRET`) removes it only if no other business still uses it.

## Before going to production

- [ ] Create each admin with `npm run admin:create` and have them store the password in a password manager.
- [ ] Set `REDIS_URL` to a managed Redis.
- [ ] Stage and promote database and app changes in order. Confirm the backup and the previewed migration list before applying production changes. Follow the [operations runbook](OPERATIONS.md#release-database-changes).
- [ ] Change or delete any hosted account created by the old test script under `supabase/snippets/`. Its password is in git history.
- [ ] Rotate any credential that was ever committed (the old Gmail app password is still in git history).
- [ ] Run `npm audit --omit=dev` (currently clean) and keep `next`, `zod` and `nodemailer` up to date.
- [ ] Confirm which Supabase keys the hosting environment uses. The service-role key must be server-side only.

## Known gaps

The full, tracked list is in [KNOWN-ISSUES](KNOWN-ISSUES.md) (section 3). Highlights:

- The in-memory fallback limiter is per process. Redis fixes that.
- The audit log (`admin_activity_log`) also records each administrator's sign-in, sign-out, password change and two-step verification changes under the category Security, with no address or code in them. A failure to write one never blocks the admin.
- Admin password reset sends an 8-character code (merchant owners get 4) to the administrator's email, with the same rate limits and a new password that must pass the full password rules. A reset does not bypass two-step verification.
- Two-step verification gives ten one-time recovery codes (only a keyed hash is stored). A recovery code signs the admin in once and is used up; two-step verification stays on. A recovery code cannot raise a session to the authenticator level, so the sign-in carries a signed pass instead (`lib/admin/recovery-pass.ts`): an httpOnly cookie tied to that one session id that ends after 12 hours or at sign-out. A new sign-in needs a code again. Turning two-step verification off removes the authenticator and the codes on the server, after the password is checked. The recovery table is server only.
- The global contact form carries a signed time stamp (`lib/form-token.ts`): a post made without opening the page, or within 3 seconds of it, is dropped.
- A valid account that is not an active platform admin gets "This account is not an administrator" at `/admin/login`, and is signed out again. It is shown only after the right password, which the business sign-in would confirm anyway, so it reveals nothing new.
- Dev-only `npm audit` findings remain in `typescript-eslint` (moderate, not shipped).
