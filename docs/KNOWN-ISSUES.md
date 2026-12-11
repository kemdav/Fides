# Known issues and tech-debt backlog
| F20 | Several screens await a server action without catching a dropped connection, so a spinner can stay or the click does nothing: customer registry and profile, walk-ins and its two dialogs, the services catalog, password reset, customer invitation, staff access, and two admin dialogs. The actions themselves now return a message for server-side failures. | `components/merchant/**`, `components/auth/forgot-password-flow.tsx`, `components/admin/*-dialogs.tsx` | P2 | M |
| F21 | The package price field steps in whole pesos, so a price with centavos is rejected by the browser. | `components/merchant/services/service-modals.tsx` | P3 | S |
| F22 | A booking with no available staff creates a placeholder "Lead Specialist" staff member instead of reporting it. | `app/actions/appointments.ts` | P2 | S |

Everything we know is not yet at production standard, in one place, so anyone can pick an item up.
Companion to the [architecture guide](ARCHITECTURE.md) (rules and target structure). When you fix an item, delete or update its row in the same PR.

How to read this:

- **Severity:** `P1` fix before launch · `P2` fix soon, risk or friction grows · `P3` cleanup, do when you touch the area.
- **Effort:** `S` under half a day · `M` one to two days · `L` several days or one per feature.
- Counts were measured on the `CPG-134-restore-admin-frontend` branch. Re-measure with the commands in [section 11](#11-how-to-re-measure).

## Status at a glance

| Check | Result |
| --- | --- |
| `npm run typecheck` | Clean (with `noImplicitReturns`, `noFallthroughCasesInSwitch`, `noImplicitOverride` on) |
| `npm run lint` | 0 errors, 0 warnings, and now type-aware: no floating or misused promises, no unnecessary assertions, no non-null `!`, no `any`, no `@ts-ignore`, `import type` enforced |
| `npm test` | 315 passing. `npm run test:db`: 135 of 135 passing. `supabase test db`: 6 of 6. `npm run test:e2e`: 10 of 10. All of them run in CI on every pull request (`.github/workflows/ci.yml`) |
| `npm audit --omit=dev` | 0 vulnerabilities |
| `npm run typecheck:strict` (adds `noUncheckedIndexedAccess`) | 130 errors, tracked in issue T1 |

---

## Waiting on the project manager (hosting setup, urgent)

The live site (https://fides-swart.vercel.app) answered 500 on every page checked on 2026-11-30, most likely because `REDIS_URL` is not set.
These need the Supabase database password and Vercel access. Do the database first, from `main`.

| # | To set up | Notes |
| --- | --- | --- |
| H1 | Back up the hosted database (schema and data). | Keep the files out of the repo: they hold personal data. |
| H2 | Record the access fix applied by hand: `supabase migration repair --status applied 20261126140000`. | Do this before any push. |
| H3 | Apply the 60 migrations this branch needs, in order: `20261126150000`, `20261126160000`, `20261127100000`, `20261127100100`, `20261127110000`, `20261127110100`, `20261129070517`, `20261129070518`, `20261129100614` (needs the `pg_cron` extension), `20261129154438`, `20261129162458`, `20261129173105`, `20261129191450`, `20261202073154` (billing, needs `pg_cron`), `20261202124145` (mail outbox), `20261202131600` (support inbox), `20261202143100` (change requests for business details), `20261202152200` (support retention, needs `pg_cron`), `20261202152300` (admin recovery codes), `20261202183000` (security events in the audit log), `20261204060000` (business verification), `20261204070000` (multiple branches), `20261204215150`, `20261204220338`, `20261205081914`, `20261205094500` (service categories, photos and featured services), `20261205134147` (inquiries written by the server only), `20261205151500` (packages and add-ons), `20261205171946` (category conflicts answered at once), `20261205173835` (in-app notifications), `20261205180219` (booking reminders, needs `pg_cron`), `20261205183611` (notification settings, email delivery, cleanup, needs `pg_cron`), `20261205214106` (mail scheduler, needs `pg_cron` and `pg_net`), `20261206101600` (reports hardening), `20261206155215`, `20261207140427` (website content), `20261207142109` (unsubscribe links, undelivered email in the activity log), `20261207144844`, `20261207145554` (website photos, review display), `20261207152453` (appointment email for guests), `20261207163444` (customers cancel and move their own bookings), `20261207163733` (contact page content), `20261207192800` (inquiries inbox), `20261208045000` (reports with packages and add-ons), `20261208071838`, `20261208072847` (customer registration), `20261208144640` (customer appointments row security), `20261208163341` (website setup markers), `20261208171200`, `20261208175954`, `20261208180224`, `20261208180225`, `20261208180914` (appointment alerts), `20261208190546` (unsent uploads are deleted, needs `pg_cron`), `20261208190900` (merchant account profile), `20261208192001` (documents typed by an administrator), `20261208202058` (subscription lifecycle and renewal reminders), `20261208211243` (trial ending reminder), `20261208221255` (packages and guest booking agree), `20261209110536` (email kinds together), `20261210070516` (custom domain routing). | Check `supabase db push --dry-run` first. Stop if it lists anything else. The code on `main` does not work without all of them. |
| H4 | Create the hosted admin account: `npm run admin:create` (see [ENVIRONMENT](ENVIRONMENT.md)). | Point it at the hosted project for that one run. |
| H5 | In Vercel, set `REDIS_URL` (a managed Redis, `rediss://`) and `NEXT_PUBLIC_SITE_URL`, check the Supabase keys and email variables, then redeploy. | New variables apply only after a redeploy. |
| H6 | After deploying, check `/api/health`, the admin sign-in and one test registration with its email. | Apply `20261211042857_align_application_identity_id_types.sql` through the reviewed migration workflow. Confirm a merchant application with Philippine National ID in staging to exercise a spelling rejected by the original hosted constraint. |
| H7 | Look for customers saved with the made-up address `ana.reyes@email.com`. | The booking form on `main` added it to "existing customer" bookings. Fixed on `admin-tenants`. |
| H8 | Switch on the mail scheduler: set `CRON_SECRET` (16+ characters) in Vercel, then save the same value and the route address in the hosted Supabase Vault (see [ENVIRONMENT](ENVIRONMENT.md#mail-scheduler)). | Until then billing mail is sent only after an admin decision or a plan price change, and notification email only right after a booking, payment, walk-in or inquiry action. Reminders and retries wait, and uploads that were never sent are not deleted. Customers, including guests who book without an account, get booking email once the migrations are applied. |
| H10 | Business addresses: set `NEXT_PUBLIC_PLATFORM_DOMAIN` (e.g. `fides.app`) and `NEXT_PUBLIC_PLATFORM_IP` (the Vercel A record address), add `fides.app` and the wildcard `*.fides.app` to the Vercel project (a wildcard needs Vercel nameservers), and point `domains.fides.app` at Vercel. When a business verifies a custom domain, add that domain to the Vercel project too so it gets a certificate. | Until the wildcard is added, businesses keep working at `fides.app/<slug>`. See [ENVIRONMENT](ENVIRONMENT.md#business-addresses). |
| H9 | Turn on TOTP multi-factor in the hosted Supabase project (Authentication, Multi-Factor) so admins can use two-step verification. | Locally, set `enroll_enabled` and `verify_enabled` to `true` under `[auth.mfa.totp]` in your own `supabase/config.toml` (it is skip-worktree here) and restart the stack. Then each admin turns it on at `/admin/account`. |

The live site runs `main`, which now includes the plan, list and report code, so the database must be updated before anything else works. Also overdue: S1 (old Gmail app password) and S10 (old test account password) below.

---

## 1. Type safety

| ID | Issue | Where | Sev | Effort | Fix |
| --- | --- | --- | --- | --- | --- |
| T1 | `noUncheckedIndexedAccess` is off. Turning it on gives 130 errors. | `laptop-svg` 26, `overview-view` 24, `lib/merchant/overview.ts` 11, `date-utils.test` 11, `appointments-view` 8, `new-appointment-modal` 7, `admin/select` 4, `register-flow` 4, ~25 more files (3 or fewer each) | P3 | M | Narrow array and record reads (`const x = list[i]; if (!x) return`), or use `.at()` / `find`. Fix file by file, then add the flag to `tsconfig.json`. Check progress with `npm run typecheck:strict`. |
| T4 | About 68 `as X` casts on rows or request data (22 in `actions/customers.ts`, 5 in `new-appointment-modal`, 3 in `booking-settings-view`, then 1-2 elsewhere). | See counts | P2 | M | Typed mappers (`row -> view model`) and zod parsing at the boundary. |
| T6 | Exported functions without explicit return types, and result unions that are not discriminated. | Most of `lib/` and `actions/` | P3 | L | Add as each feature migrates. |
| T7 | One default export outside Next special files. | `components/landing/provider-header.tsx` | P3 | S | Switch to a named export and update the import. |
| T8 | 9 `eslint-disable` lines. Two for `<img>` previews are fine; seven silence `react-hooks/set-state-in-effect` or `exhaustive-deps` in modals. | `new-appointment-modal` (457, 459, 464), `walk-in-modal` (86, 91, 128), `assign-slot-modal` (92), `register/controls` 515, `register-flow` 664 | P3 | M | Rework the modals so state resets by `key` or derived state instead of effects, then drop the disables. |

## 2. Architecture and structure

Full target in [ARCHITECTURE](ARCHITECTURE.md). Open items:

| ID | Issue | Where | Sev | Effort |
| --- | --- | --- | --- | --- |
| A1 | Actions mix input parsing, tenant checks, rules and Supabase queries. 35 exported actions in 5 large files. | `customers.ts` 1,305 lines, `website-settings.ts` 609, `walk-ins.ts` 498, `appointments.ts` 465, `booking-settings.ts` 331 | P2 | L (per feature) |
| A3 | Three result conventions (admin now uses `lib/result.ts`, the target shape): `{ success }` (~89 uses), `{ ok }` (password reset), custom state objects (login, contact, admin login). | `actions/*` | P2 | M |
| A5 | Pages and one client component talk to Supabase directly: 11 `page.tsx` files, and `walk-ins-view.tsx` creates the browser client. | `(site)/[slug]/dashboard/**` | P2 | M |
| A6 | Feature code is spread across `lib/merchant`, `lib/storefront`, `lib/admin`, `lib/applications`, `lib/validations` and `components/*`. | `src/lib/**` | P3 | L |
| A8 | Stray files: `test-resend.mjs`, stale `CHANGES.md`, `docs/archived/`, and `api/merchant/transactions` (no screen calls it). | repo root, `src/app/api` | P3 | S |
| A9 | 29 files are over about 300 lines. Largest: `appointments-view` 1,575, `customers.ts` 1,305, `register-flow` 1,108, `overview-view` 1,086, `website-settings-view` 1,069, `lib/applications/service.ts` 1,068, `booking-settings-view` 917, `new-appointment-modal` 911, `customer-modals` 789, `customers-registry-view` 773, `customer-profile-view` 736, `register/controls` 718. | See [ARCHITECTURE 10.1](ARCHITECTURE.md) | P3 | L |

## 3. Security and data

Controls that exist are listed in [SECURITY](SECURITY.md). Still open:

| ID | Issue | Sev | Effort | Notes |
| --- | --- | --- | --- | --- |
| S1 | The old Gmail app password is still in git history. | P1 | S | Revoke it in the Google account (history rewrite is optional). |
| S8 | **The hosted database does not have the admin migrations yet.** The access hotfix (`20261126140000`) was applied by hand and verified on 2026-11-28, and the checks for earlier misuse returned no rows, but it is not recorded in the hosted migration history. | P1 | S | H1 to H3 above, and the release steps in [SECURITY](SECURITY.md). |
| S10 | A test account script with an email and password was committed under `supabase/snippets/`. It is untracked now but stays in git history. Change that password anywhere the account exists. | P1 | S | |
| S2 | The Figma "unauthorized role" state on the admin login is not wired: a valid account that is not an administrator gets the same message as a wrong password, on purpose. | P3 | S | Decide whether to tell them. |
| S4 | The in-memory rate-limit fallback is per process during a Redis outage. | P2 | S | Production startup requires `REDIS_URL`. Monitor Redis availability so an outage does not extend per-process fallback. |
| S6 | The storefront contact forms have only a honeypot and a rate limit. The global contact form also needs a signed time stamp that a person takes a few seconds to earn. Neither has a captcha. | P3 | S | Consider a captcha if abuse appears. |
| S11 | The merchant who sends a customer invitation also gets the link, so they can create a confirmed account for a new email address they do not own. Existing accounts are safe: they need their current password. | P2 | M | Email the link to the customer only, or confirm the address before the account is usable. |
| S12 | Row security lets any member of a business read its `subscription_invoices`. The PDF route is limited to owners and admins. | P2 | S | Narrow the select policy in a new migration. |

The legacy S7 admin environment issue was superseded by Supabase Auth and `platform_admins`. Production Node.js startup rejects missing Supabase and Redis settings. Hosted access still depends on the admin migrations and account setup described in [ENVIRONMENT](ENVIRONMENT.md).

## 4. Testing

| ID | Issue | Sev | Effort |
| --- | --- | --- | --- |
| Q1 | Unit tests cover helpers (dates, admin guard, plan catalog and others), and the tenant boundary is covered by database tests. Most services, schemas and merchant actions still have no unit tests of their own. | P2 | L (grows with the migration) |
| Q3 | These flows were not exercised by automation and need a manual or e2e check: admin "Approve" verification dialog, assign-slot modal (needs a waiting-list entry), appointment cancel dialog on a phone, registration steps 3 to 6, password reset end to end. | P2 | M |

## 5. CI, operations and observability

| ID | Issue | Sev | Effort |
| --- | --- | --- | --- |
| O2 | No PR template with the review checklist from [ARCHITECTURE 13](ARCHITECTURE.md). | P2 | S |
| O3 | Server error reporting and the uptime workflow are implemented. Set the hosted DSNs and GitHub variables, confirm both alert deliveries, and review any platform log collection. See [Operations](OPERATIONS.md#error-tracking-and-uptime). | P1 | S |
| O4 | The protected staging and production migration workflow is defined. Set up the GitHub environments and verify the workflow against staging before enabling production. See [Operations](OPERATIONS.md#release-database-changes). | P1 | S |
| O5 | Backup and restore procedures are documented. Run the first isolated drill and record recovery time and data loss. See [Operations](OPERATIONS.md#back-up-and-rehearse-recovery). | P1 | S |
| O8 | The Terms, Privacy Policy and Help copy in `src/lib/legal/` is a draft. The entity name, address and privacy email in `src/lib/legal/entity.ts` are placeholders. Needs legal review and the real details before launch. | P1 | S |
| O9 | The sitemap lists up to 50,000 URLs (one file, four pages per published storefront, about 12,000 storefronts). Beyond that it needs `generateSitemaps` to split into several files. | P3 | S |

## 6. Frontend and UX

| ID | Issue | Where | Sev | Effort |
| --- | --- | --- | --- | --- |
| F1 | `AdminModal` is a thin wrapper kept for admin dialog widths and the title id. Could become a `size` prop on the shared `Modal`. | `components/admin/admin-modal.tsx` | P3 | S |
| F2 | `ui/CheckIcon` (two-colour disc and tick) has no single-colour Solar equivalent. | `components/ui/check-icon.tsx` | P3 | S |
| F3 | Literal colours remain in email HTML, `themeColor`, OpenGraph images, brand defaults, colour-picker swatches, mascot and laptop artwork, and one-off shadows. Tenant workspace and customer UI accents use the shared branding palette. | various | P3 | S |
| F5 | The register flow still owns its step layout. The upload and summary steps share document categories. Browser drafts save form details only. The larger step layout is still a candidate for extraction. | `src/app/register/**` | P3 | L |
| F6 | `book-settings` icon is a Solar notebook plus gear composed by hand (no single Solar icon). `shield` is only partly Solar. | `admin/icon-data.ts` | P3 | S |
| F7 | `loading.tsx` exists only for the merchant dashboard and admin. Other data pages, including storefront pages, have none. | `src/app/**` | P3 | S |
| F8 | Accessibility pass not done: keyboard order in dialogs with nested dropdowns, screen reader labels on icon-only buttons, colour contrast on `subtle` text over tinted cards. Merchant editors share a discard confirmation with initial focus on Keep editing. The merchant sidebar footer, branch switcher, and mobile notification bell have accessible names and visible focus states. Notification transitions respect reduced motion. | whole app | P2 | M |
| F9 | Add Business Verification under Website / Account Settings. Group deferred documents under Invoicing & BIR Tax Exports (ATP/PTU, service invoices, registered books), Public Storefront & Online Payouts (address proof, barangay clearance, community tax certificate, zoning clearance, fire safety certificate), and Staff Health & Regulated Services (LGU health cards, pathogen and sterilization training). Apply each group's requirements when enabling the associated capability. **Built:** Business verification panel (`/[slug]/dashboard/settings/verification`), admin review (`/admin/business-documents`) and server-side enabling in `features/business-verification`; the database refuses to enable a capability until its group is approved. **Open:** existing features (BIR exports, publishing, regulated services) do not read `tenant_capabilities` yet. | `src/lib/registration/document-requirements.ts` | P2 | L |
| F23 | Customer notifications can open an appointment loaded in Overview. Links to older bookings and receipts still need live detail screens. | `components/customer`, `features/user-notifications/model.ts` | P2 | S (once those screens load live records) |
| F24 | There are no text messages, by choice, because they cost money. The mail app's own unsubscribe button needs an https site and a provider that signs mail, and has only been tried locally. With `MAIL_TRANSPORT=edge`, redeploy `send-fides-email` so it passes the unsubscribe headers. The bell loads up to 200. | `features/user-notifications`, `lib/mail` | P3 | S |
| F25 | The Receipts page loads every recorded payment of the signed-in customer (paid, partial, refunded and voided) with KPI cards, search, a status and payment-date filter, receipt details and a server-made PDF preview and download. Refunded and voided payments are listed but never counted as money paid. Receipts are operational, not BIR official receipts: there is no official receipt numbering, and discounts or individual add-ons and package contents are not itemised. A new account is joined to one earlier guest record with the same email, so history on a second record with that email stays with the business only. | `app/(site)/[slug]/customer`, `features/customer-receipts`, `features/customer-signup` | P2 | M |
| F26 | Anyone holding the email's Manage booking link can move or cancel that booking, within the business's time limits; the link does not expire. It keeps working while the website is offline (the booking still exists), but not while the business is suspended. Signed-in portal pages are closed while offline. A move keeps the same staff member, length and branch. A waiting-list entry with no customer record has no address to email. Guest emails have no unsubscribe link because they are only about that person's own booking. | `features/customer-appointments`, `features/user-notifications` | P3 | M |
| F11 | The storefront gates public pages on publication and allows signed-in owners to preview draft content. Owners can set the public website live or offline in Website settings. Website Settings uses the active origin for storefront links and an accessible color picker that applies draft colors only to the preview. The dashboard continues to use the published palette until changes are published. Website-address edits remain local until Publish Changes is confirmed; draft saves retain the live slug, and a published slug change redirects the dashboard to its new route. Customer Contact stores phone numbers as +63 followed by up to 10 digits. The full website preview opens in a separate tab using the current editor draft. The Business Information tab is now Contact Us, with editable hero copy and photo, contact information and editable grouped opening-hour schedules with selectable weekdays, plus customizable section copy and closing call-to-action beside a draft Contact page preview. The public Contact page includes an address-linked Google Maps card and omits unavailable contact rows. The About Us tab previews and publishes the tenant story, mission, expectation cards, closing copy, and the mission photo. The inline preview loads a dedicated frame and receives the current draft after the frame is ready. Inline and full previews use the same service photo fallbacks as the storefront. The split-view website preview fits the storefront content up to the height of the adjacent settings column. Stacked previews have a capped viewport, and the About preview opens inline on mobile. Website Settings renders its controls client-side to avoid hydration warnings from browser autofill attributes. Website Settings uses the dashboard scroll area with a sticky action bar. The About hero displays the uploaded logo or merchant initials in an outlined panel. Website settings stores the published initials when the merchant publishes changes. The Branding & Landing Page tab supports a dedicated About section photo, with the homepage cover as its fallback. Publishing a public website requires a homepage cover photo. Older public sites without a cover show a text-only homepage hero. The taller About preview shows labeled placeholders for empty sections. Published pages omit empty optional sections. Visitors to an offline storefront see a dedicated notice styled with the business logo and color palette. Unpublished storefront pages return a branded offline screen with HTTP 404. Unknown business paths return HTTP 404, and suspended workspaces keep their route-specific restrictions. | `app/(site)/[slug]` | P3 | S |
| F12 | The BIR books are internal summaries, not an accredited format. References are payment references (no official receipt or invoice numbering), refunded and voided payments are left out rather than shown as reversals, discounts are not itemised, and the Sales Journal splits VAT at the current rate. Have an accountant confirm the layout before relying on it for filing. | `features/reports`, `report_ledger` | P1 | L |
| F13 | The new booking form's "Required resource" list is a fixed list keyed to demo service names and is not yet persisted (packages and add-ons are now DB-backed and persisted on `appointment_services`). | `components/merchant/new-appointment-modal.tsx` | P2 | M |
| F14 | The appointments list shows phone bookings as "Online" (reports count them as phone). | `lib/date-utils.ts` `mapDbSourceToUi` | P3 | S |
| F15 | Availability and Staff & Permissions use the shared full-screen loading dialog for pending operations. The Availability weekly table supports dated shifts, breaks, and approved leave. The table editor saves working-day changes together, including unchecked days. Weekly repeat applies to 12 weeks of dated shifts. Resource and upcoming closure rows open edit or read-only details based on permissions, and both editors confirm before discarding unsaved changes. The Closures & Approved Leave dialog lists and edits both record types. The calendar still uses demo staff shifts, and indefinite recurring templates need persistence. Resource capacity and service links are stored, but booking allocation and resource-specific hours and closures still need implementation. | `components/merchant/availability` | P2 | M |
| F16 | Merchant My Account saves profile (name, phone, timezone, kept in Supabase Auth user metadata), profile photo (private `merchant-account-photos` bucket), password change (current password required, rate limited) and sign-out of other devices through `features/merchant-account`. The phone number is optional, kept as +63 and ten digits. An authenticator app can be set up (QR code and 6-digit check) and turned off (current password required) from the same screen. Workspace sign-in prompts for the authenticator code when enrolled. Automatic code submission runs in a React transition so the pending state stays in sync. **Open:** merchant authenticator recovery codes are still unavailable. Its Business Verification summary shows live capability progress and links to the dedicated screen. The primary and supporting document panel (`account-documents.tsx`) is not on the page; live onboarding document metadata is unavailable in the merchant workspace. Capability documents support upload, replacement, and submission details. Opening stored capability files is limited to platform admins, and merchants have no delete operation. Merchant and customer accounts share a live Supabase session list with per-device and bulk sign-out. The account service still needs broader automated coverage. | `src/features/merchant-account/**`, `src/components/merchant/account/**`, `src/components/merchant/verification/**` | P2 | M |
| F17 | Customer Overview loads tenant-scoped upcoming appointments, recent completed visits, visit KPIs, and the linked customer name from the signed-in customer profile. The Book Appointment modal loads live services, add-ons, staff, branches, and availability, then creates appointments through the shared booking service. Live Overview rescheduling loads availability for the appointment's services and assigned staff, then uses the authenticated customer reschedule action with server-side ownership, policy, and conflict checks. Booking and rescheduling use the shared success modal; the Next Appointment card shows the Manila weekday with the date and time, abbreviated on mobile. Booking phone numbers prefill from the customer profile and use the registration form's +63, numeric-only, 10-digit format. The customer sidebar and Unread Updates card use stored appointment notifications, and marking updates read persists in the database. The customer bell shares the inbox used by the Unread Updates card. Overview cancellation dialogs now call `cancelCustomerAppointmentAction` and refresh the dashboard and notification inbox; non-`bella-vita` `/customer/bookings` redirects still need alignment (`CPG-281`). The server checks storefront visibility before rendering the portal. The Next.js dev indicator is disabled globally to keep dashboard controls visible. | `src/app/(site)/[slug]/customer/**` | P3 | L |
| F18 | Customer My Bookings (`/[slug]/customer/appointments`) now loads tenant-scoped Supabase appointments, line items (`appointment_services`), payments/receipts, QR check-in codes, reviews, and live cancel/reschedule slot actions (CPG-126). | `/[slug]/customer/appointments` | P3 | M |
| F19 | Bella Vita Studio reviews use mock visits and a shared browser store. Bea can rate a completed visit from a reminder with a star and sentiment preview. Merchant owners and admins can moderate and reply, and approved entries update the storefront in the same browser. Reviews uses the Appointments metric cards and shares the responsive status and search toolbar with Inquiries. Reviews persist on the same origin and reset when site storage is cleared. Website Settings publishes the review section visibility, layout, sort order, and selected review IDs. The review picker supports search, shows the selection count, and provides an outlined Clear selection button. Manual ordering uses draggable handles and keyboard arrow keys. The storefront rating summary appears above the review cards, including in the website preview. The preview uses a compact empty state for a custom selection and grows as review cards are added. The review content itself still comes from the demo browser store. | `src/components/reviews`, `src/components/merchant/reviews` | P3 | M |
| F29 | A signed-in customer who opens `/<slug>/dashboard` gets the merchant 404 page, which offers "Back to dashboard", Appointments and Customers links they cannot use. No data is shown. | `app/(site)/[slug]/dashboard/not-found.tsx` | P3 | S |

## 7. Documentation and process

| ID | Issue | Sev | Effort |
| --- | --- | --- | --- |
| D1 | `README.md` email section describes Resend while the default is Gmail SMTP. | P3 | S |
| D2 | `CHANGES.md` is stale. Replace with release notes generated from PRs, or delete. | P3 | S |
| D3 | No `CONTRIBUTING.md` (branching, commit style, PR checklist). `AGENTS.md` has the rules for agents. | P2 | S |
| D4 | No architecture decision records (ADRs). Start with "single Next.js app on Supabase, no separate backend". | P3 | S |

## 8. Admin portal still to build

The foundations are in place (admin sign-in, guard, one plan catalog, transactional decisions). Order of work:

| ID | Still to build | Sev | Effort |
| --- | --- | --- | --- |
| AD3 | Plan leftovers: branch management and plan limits are implemented, but the pricing page bullets are free text and are not tied to what is enforced. | P2 | M |

## 9. Suggested order of work

1. **Safety net first (P1):** S1 revoke the old secret, O3 error tracking. (CI, cross-tenant RLS tests and e2e smoke tests are in place.)
2. **Pilot migration:** `appointments` and `walk-ins` into `features/` with A3 one result type ([ARCHITECTURE section 9](ARCHITECTURE.md)).
3. **Type safety:** T4 replace row casts with typed mappers feature by feature.
4. **Next features:** customers, booking settings, website settings (A1, A5, A9).
5. **Hardening:** T1 `noUncheckedIndexedAccess`, S2 admin reset/MFA, Q3 more e2e flows, F8 accessibility.

### Fixed recently (for context)

The unauthenticated `/website-settings` demo editor and the `isDemo` stubs are gone, and website setup has no browser-only demo mode any more. `/website-settings/preview` stays: the real editor uses it. Database types are regenerated with `npm run db:types` into `database.generated.ts`, and `database.types.ts` adds the few adjustments the generator cannot know (nullable function arguments, trigger-filled `branch_id`). There are no `as unknown as` casts left in `src` (T2, T3). Every merchant action and route now checks access through `lib/merchant/access.ts` `resolveTenantAccess`, including customers, booking settings, subscription, services, staff, website settings, the invoice PDF and transactions (A2). Legacy `/dashboard` revalidations and the empty `(dashboard)/account` layout were removed; the old `/dashboard` and `/tenant-dashboard` addresses still forward in the middleware for old links.

CI runs on every pull request and on `main` (`.github/workflows/ci.yml`). One job runs typecheck, lint (cached on pull requests, full on `main`), unit tests and `npm audit --omit=dev`. The other starts a fresh local Supabase from the migrations and seed, then runs the pgTAP catalog checks (`supabase/tests`: RLS on every table, `security_invoker` views, `search_path` on every security definer function, and an allow list of the four functions `anon` may call), the database tests (including `tenant-isolation.test.mjs`: one owner cannot read, add, change, delete or move rows of another business, or call its business functions), a production build, and the Playwright smoke tests in `e2e/` (staff and customer sign-in, website setup through publishing, guest booking, QR check-in, 390px overflow). The report test no longer inserts an appointment without staff.

Website Settings opens a "Brand your website" guide the first time an owner sees the Branding & Landing Page tab: logo, business name, fonts, colours, live preview, then Save draft and Publish changes. "Show me around" in Brand Identity replays it. Progress is kept per person and business in `merchant_tutorial_progress` (`20261210053142_merchant_tutorial_progress.sql`), so a closed guide stays closed on every device.

Signed-in tutorial progress is kept in the customer's account. Guest storefront progress uses a separate browser key. Older browser tutorial values are ignored because their owner cannot be determined. The customer resume card sits in the page layout, and full website previews can open in a dialog when the browser blocks a new tab. The merchant tutorial table requires a working membership role for reads and writes.

Customers no longer select `payments` directly. `payments_customer_select` is dropped, and the receipts and My Bookings pages read through `customer_payments(p_tenant_id)`, which returns only the caller's rows and leaves out notes, refund and void reasons and who recorded the payment (`20261210045157_customer_payments_columns.sql`).

Merchant and customer portal navigation, page and card headings, and dialog titles use Title Case.

Tenant sign-in and customer registration tolerate attributes injected by browser extensions before hydration. Local booking requires the existing `20261129191450_plan_management.sql` migration for the booking-limit RPC.

Customer registration verifies email before creating an Auth account and linking its customer record at the published business. Verification uses the full-page merchant dashboard loader while sending or resending a code, six code tiles, and an email styled with the published brand palette. The verification email shows the uploaded merchant logo, or the merchant-configured initials when no logo is set. The code is checked automatically when all six digits are entered, with a Create account button available as a fallback and invalid-code feedback shown inline. A clear “Wrong email? Change it” action sits below the recipient details. Resend is grouped with its cooldown. The form shares the staff password checklist, hides it when a valid password field loses focus, and requires agreement to the Terms of Service and Privacy Policy. Both links open the platform `/terms` and `/privacy` pages in a new tab. The optional phone input uses a fixed +63 prefix and accepts up to ten digits. A phone number can distinguish guest records with the same verified email. Phone-only guest records require help from the business. Registration and password recovery link to the branded workspace sign-in at `/[slug]/login`, which authenticates staff, tenant admins, owners, and linked customers. Storefront Book Now links open the same page with the customer signup link enabled. Customers land on the tenant booking page by default. Sign-in from the customer dashboard returns to that same dashboard. The platform admin portal and staff invitation acceptance keep their existing entry points.

Offline QR check-in validates the queue record before saving it, confirms after local storage commits, and replays on reconnect or through Background Sync. Local write failures return to code entry with a retry message. A sync results dialog reports confirmed updates, rejected codes, and entries still awaiting a retry. Completed results stay on the device until acknowledged, including when sync finishes in the background.

The Payments dashboard read now runs through a server-only service and queries after the shared tenant guard. Registration, invitation, and storefront entry points use the shared Redis limiter. Production validates Redis configuration at startup.

Local databases initialized from the legacy numbered migrations can also lack the Payments dashboard columns. Applying the existing `20261124192400_payments_module.sql` migration restores payment details, appointment balances, and the VAT setting.

The admin shell's billing attention counts also require `20261202073154_billing.sql`, which adds `verified_amount_cents`. If that column is missing locally, apply pending local migrations with `supabase migration up --include-all`; this does not reset the database. For hosted environments, follow H3's dry-run and migration procedure instead.

Removed bottom-right success toasts from catalog, appointment, and walk-in actions. Existing confirmation dialogs and error messages still provide feedback.

Local databases initialized from the legacy numbered migrations can lack the catalog columns needed by Services. The existing `20261122141500_service_management.sql` migration restores the Services, Packages, and Add-ons columns without a database reset. The service categories and photos migration adds the photo column, a tenant-scoped public photo bucket, and catalog mutations. Apply it before deploying the Services UI.

Service category management opens beside Filter and shares the catalog form dialog layout. Dragging or using the arrow keys updates the draft order. The inline check accepts a draft name and the X cancels the current name edit. Confirming category deletion adds it to the draft. Save changes applies deletions, names and order in one transaction, and closing with unsaved edits opens the discard dialog. Saved deletions leave linked services uncategorized. Apply the service category management migration before deploying this dialog.

Staff account setup uses the workspace sign-in layout and shows five clearly worded password requirements with visual progress once typing begins. Password-mismatch feedback appears as a padded alert only when needed; the creation loader uses the business logo when available, while the header retains the workspace name. Unavailable invitations use the shared workspace sign-in layout with static next-step guidance. Account creation validates all five rules on the server.

The tenant QR check-in placeholder moved from the sidebar to the booking toolbar on Overview and Appointments. The camera starts automatically and manual entry is available below the preview. QR check-in uses the same Appointment Details dialog as the appointment table, with a Back action to return to code entry.

Orange-filled elements, including loading initials and selected appointment view controls, use the exact configured Main color for their foregrounds. Featured KPI progress fills and Website Settings previews use the same color.

Unauthenticated account-request API removed; tenant checks added to walk-in and appointment-status actions; walk-in RPC guard
(`assert_tenant_operator`, migration `rpc_tenant_guard`); rate limiting with Redis; patched `next`, `zod`,
`nodemailer`; shared `Modal`, `Button`, field and icon components; token-based colours and shadows; 404, error and loading pages;
all lint warnings; type-aware lint rules and three extra compiler flags enabled.

## 10. Rules for working through this list

- One issue (or one tight group) per PR, with the ID in the title.
- Add or update tests with the fix. For migrations of a feature, pin current behaviour with tests first.
- Update this file in the same PR (remove the row or change its numbers).
- Do not add new `any`, casts or direct Supabase calls while you are in there. The linter blocks most of it.

## 11. How to re-measure

```bash
npm run typecheck          # compiler (strict + the 3 extra flags)
npm run typecheck:strict   # adds noUncheckedIndexedAccess, expect 130 errors until T1 is done
npm run lint               # type-aware ESLint, must stay at 0 errors and 0 warnings
npm test                   # unit tests
npm audit --omit=dev       # dependencies

grep -rn "as unknown as" src --include=*.ts --include=*.tsx            # must stay empty
grep -rn "eslint-disable" src                                            # T8
grep -rlE "\.from\(" src/app --include=page.tsx                          # A5
find src -name "*.ts" -o -name "*.tsx" | xargs wc -l | sort -nr | head   # A9
```

## 12. Owners

Assign an owner per row in the project board, not in this file, so it does not go stale.

## 13. Guided tours

The merchant dashboard tour and team notification inbox load for active workspaces. The tour has one spotlight per step with 6px padding, a 55% ink scrim, and a bottom sheet below 640px. Same-route spotlights and cards ease over 300ms, and card content enters over 250ms. The scrim stays in place while the destination settles. The tour respects reduced-motion preferences.

The merchant welcome opens on the overview after setup is completed, dismissed, or deferred. Publishing and deferring use a tab-scoped handoff, and the publish handoff can recover an old dismissal from before onboarding was gated. Completed tours stay completed. The **Guided Tour** panel at the bottom of Account replays the role-filtered tour. The browser records completion when the ending dialog closes and returns merchants to the overview. Closing or skipping earlier leaves the current route in place.

The customer dashboard tour covers booking, the next appointment, receipts, and My Account. Registration sets a browser-only, workspace-scoped welcome marker. My Account offers replay and confirming completion returns to the customer dashboard. Storefront headers and the branch chooser open the same six-step public booking guide on demand. Guests can replay it from **How booking works**.
