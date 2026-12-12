# Technical Release Dossier

**CPEPE463 - Software Development 3**

---

## 1. Project Overview & Live Deployment

- **Team Name:** peterOS
- **Application Name:** Fides
- **Target Users / Domain:** Local service-based enterprises (salons, spas, wellness clinics, studios, and consultation/repair businesses), their business owners and front-desk staff, their booking customers, and Fides platform administrators. Fides replaces manual chat-based scheduling with a verified multi-tenant booking storefront, unified online/phone/walk-in scheduling, QR check-in PWA, and operations/BIR reporting dashboard.
- **Live Production URL:** `https://fides-swart.vercel.app` (Latest Vercel production deployment URL: `https://fides-eav029up7-breadfish09s-projects.vercel.app`)
- **Health Check / Status Endpoint:** `https://fides-swart.vercel.app/api/health` (returns HTTP `200` JSON `{"status":"ok","service":"fides","timestamp":"..."}` via [`src/app/api/health/route.ts`](../src/app/api/health/route.ts))
- **Hosting / Cloud Platform:** Vercel (Next.js App Router hosting, Preview & Production deployments), Supabase Cloud (PostgreSQL, Auth, Realtime, Storage, RLS, `pg_cron` / `pg_net`), Managed Redis (rate limiting), Sentry (server-side error tracking), and GitHub Actions (CI & uptime monitoring)

### Demo Credentials (Per User Persona)

> **Note:** The credentials below come from the local/QA seed fixtures ([`supabase/seed.sql`](../supabase/seed.sql) and [`supabase/seed-customer-dashboard.sql`](../supabase/seed-customer-dashboard.sql), tenant slug `bella-vita` — *Bella Vita Studio*). Confirm or replace passwords with the live hosted database credentials before submission if hosted accounts differ.

| Persona / Role | Email / Username | Password | Key Workflows to Test |
| --- | --- | --- | --- |
| **Platform Admin** (`/admin/login`) | `admin@fides.app` *(backup: `ops@fides.app`)* | `Password123!` *(local seed — confirm live)* | Merchant application & business document verification, tenant status/suspension, subscription plan & billing review, support inbox, security/activity audit log |
| **Merchant Owner** (`/bella-vita/login`) | `owner@bellavita.com` | `Password123!` *(local seed — confirm live)* | Overview KPIs, appointments calendar, walk-ins & queue, QR check-in, services/packages/add-ons, staff & availability, website setup/publishing, BIR books & reports, subscription & business verification |
| **Merchant Staff / Receptionist** (`/bella-vita/login`) | `staff@bellavita.com` *(receptionist: `reception@bellavita.example`)* | `Password123!` *(local seed — confirm live)* | Staff schedule view, walk-in entry creation & waiting-list slot assignment, QR code check-in scanner, manual payment logging |
| **Registered Customer** (`/bella-vita/login`) | `hannah@example.com` | `Password123!` *(local seed — confirm live)* | Branded storefront browsing (`/bella-vita`), self-service booking, AI Concierge chat drawer, one-time QR booking pass, My Bookings (reschedule/cancel/rate & review), Receipts & PDF download, Profile & DPA data export/erasure |

---

## 2. Videos & User Documentation

- **Pitch Video (2–3 min max):** `[TBD — Paste Unlisted YouTube / Loom / Google Drive link]` *(Remotion pitch video project is staged on the `pitch-video` branch)*
- **Feature Walkthrough Video(s) (Recorded on Live URL):** `[TBD — Paste Streaming Link or Playlist / Folder Link]`

### Walkthrough Timestamps / Table of Contents

> Fill in final timestamps and speaker names once the live walkthrough recording is finalized.

| Timestamp / Video Clip | User Persona | Features Demonstrated | Narrated By |
| --- | --- | --- | --- |
| `00:00 – 02:30` *(TBD)* | Guest / Merchant Onboarding | Platform landing page (`/`), merchant registration & document upload (`/register`), login (`/login`, `/[slug]/login`), Website Setup Wizard & storefront publishing | `[Member Name — TBD]` |
| `02:30 – 07:00` *(TBD)* | Customer | Verified tenant storefront (`/[slug]`), service/package/add-on booking flow, AI Concierge chat drawer, one-time QR pass, My Bookings (reschedule/cancel/review), Receipts & PDF download, Profile/2FA & DPA controls | `[Member Name — TBD]` |
| `07:00 – 10:30` *(TBD)* | Merchant Owner & Staff | Overview dashboard, unified Appointments calendar, Walk-ins & Waiting List, PWA QR Check-In scanner, Staff & Availability schedules, Website Settings, BIR Reports & Books | `[Member Name — TBD]` |
| `10:30 – 12:15` *(TBD)* | Platform Admin | Admin login (`/admin/login`), merchant verification & document approval (`/admin/verification`, `/admin/business-documents`), tenant/plan/billing management, support inbox & activity audit log | `[Member Name — TBD]` |

---

## 3. System Architecture & Engineering Standards

### Tech Stack

- **Frontend:** Next.js `16.4.6` (App Router), React `19.2.8`, TypeScript `5` (strict mode), Tailwind CSS `v4`, Leaflet (`1.9.4`) for interactive maps, `jsqr` (`1.4.0`) & `qrcode` (`1.5.4`) for QR check-in scanning and pass generation, PWA manifest + service worker (`public/sw.js`) with offline QR check-in sync.
- **Backend / API:** Next.js `16.4.6` Server Actions & Route Handlers (`src/app/api/**`), TypeScript `5`, Zod `4.6.7` boundary schema validation, layered `entry -> service -> queries` architecture with shared tenant access guard (`resolveTenantAccess`) and admin guard (`src/lib/admin`).
- **Database / Storage:** Supabase PostgreSQL with Row Level Security (RLS) across all tables, `SECURITY DEFINER` RPCs with `assert_tenant_operator` and locked `search_path`, `pg_cron` and `pg_net` scheduled jobs (reminders, mail outbox, subscription lifecycle, abandoned upload cleanup, custom domain rechecks), and Supabase Storage (public service/website media buckets and private verification/account document buckets).
- **External Services / APIs:**
  - **Authentication & Realtime:** Supabase Auth (`@supabase/ssr`, `@supabase/supabase-js`) with cookie SSR sessions and TOTP 2FA, plus Supabase Realtime.
  - **AI Concierge:** Google Gemini API (`@google/genai` `2.27.0`, 3.0s timeout ceiling) implemented in backend actions ([`src/app/actions/concierge.ts`](../src/app/actions/concierge.ts)); storefront drawer currently runs scripted flows (`concierge-script.ts`) while live backend wiring is tracked under [`CPG-283`](https://peteros.atlassian.net/browse/CPG-283).
  - **Email:** Transactional SMTP via `nodemailer` (`10.6.1`) and optional `resend` (`6.38.1`) / Supabase Edge mail transport.
  - **Rate Limiting & Observability:** Managed Redis via `ioredis` (`6.0.0`) with in-memory fallback, structured JSON logging (`src/lib/log.ts`), and Sentry envelope error reporting (`src/lib/error-tracking.ts`).

### Formal Engineering Documents

- **SDD Link:** `[TBD — Add shared Google Drive / Docs URL]` *(Repository copy: [`Documents/SDD.pdf`](../Documents/SDD.pdf) / [`Documents/SDD.md`](../Documents/SDD.md))*
- **SRS Link:** `[TBD — Add shared Google Drive / Docs URL]` *(Repository copy: [`Documents/SRS_fides-1.pdf`](../Documents/SRS_fides-1.pdf) / [`Documents/SRS_fides-1.md`](../Documents/SRS_fides-1.md))*
- **SPMP Link:** `[TBD — Add shared Google Drive / Docs URL]` *(Repository copy: [`Documents/SPMP_Fides.pdf`](../Documents/SPMP_Fides.pdf) / [`Documents/SPMP_Fides.md`](../Documents/SPMP_Fides.md))*

---

## 4. DevOps, CI/CD & Release Operations

- **Repository URL:** `https://github.com/kemdav/Fides`
- **Branching & PR Strategy:** Feature-branch workflow targeting a protected `main` branch (`protected: true`), using Jira-keyed branches (e.g., `CPG-*`) merged via Pull Requests (93+ PRs merged to `main`).
- **CI/CD Tooling:** GitHub Actions (automated checks, database security tests, E2E smoke tests, staged DB migrations, and scheduled uptime checks) + Vercel Git integration (automatic Preview deployments on PRs and Production deployments on `main`).
- **Pipeline Configuration File(s):**
  - CI pipeline: [`.github/workflows/ci.yml`](https://github.com/kemdav/Fides/blob/main/.github/workflows/ci.yml)
  - Database migrations: [`.github/workflows/database-migrations.yml`](https://github.com/kemdav/Fides/blob/main/.github/workflows/database-migrations.yml)
  - Scheduled uptime monitor: [`.github/workflows/uptime.yml`](https://github.com/kemdav/Fides/blob/main/.github/workflows/uptime.yml)
- **Latest Green Build / Test Run (`main`):** [GitHub Actions Run #48762172535](https://github.com/kemdav/Fides/actions/runs/48762172535) (commit `6085c35`, 2026-12-11 — passed both *Typecheck, lint, unit tests, audit* and *Database security tests and E2E smoke tests* jobs)
- **Latest Successful Production Deployment:** Vercel Production Deployment ID `8468390285` (commit `6085c35`, 2026-12-11) — [`https://fides-eav029up7-breadfish09s-projects.vercel.app`](https://fides-eav029up7-breadfish09s-projects.vercel.app) (aliased to `https://fides-swart.vercel.app`)
- **Observability / Monitoring Proof:**
  - Liveness endpoint [`/api/health`](../src/app/api/health/route.ts) polled every 5 minutes by [`.github/workflows/uptime.yml`](https://github.com/kemdav/Fides/blob/main/.github/workflows/uptime.yml) (requires `UPTIME_ENABLED=true` and `PRODUCTION_HEALTH_URL` repo variables).
  - Server-side error reporting via Sentry envelope ingestion ([`src/lib/error-tracking.ts`](../src/lib/error-tracking.ts)) and Next.js `onRequestError` hook, plus redacted structured JSON logging ([`src/lib/log.ts`](../src/lib/log.ts)).
  - Operational runbook documented in [`docs/OPERATIONS.md`](../docs/OPERATIONS.md). *(Attach `[TBD — Screenshot of Vercel logs / Sentry / GitHub uptime run]` if hosted Sentry/uptime alerts are enabled for submission.)*

---

## 5. QA, Testing & Known Limitations

- **Automated Test Types Implemented:**
  - **Static Checks:** TypeScript typecheck (`next typegen && tsc --noEmit`), type-aware ESLint (`0` errors, `0` warnings), and production dependency audit (`npm audit --omit=dev`).
  - **Unit Tests:** Node built-in test runner (`src/lib/__tests__/*.test.ts`) — **319 passing tests across 93 suites** verified on `main`.
  - **Database Security & RLS Integration Tests:** `scripts/tests/*.test.mjs` (**135 tests** including cross-tenant isolation, RBAC, billing, privacy, and RPC guards) + pgTAP database catalog checks (`supabase/tests/database_security.test.sql` — **6 checks** verifying RLS on every table, `security_invoker` views, `search_path` on `SECURITY DEFINER` functions, and `anon` allowlist).
  - **E2E Smoke Tests:** Playwright (`e2e/*.spec.ts` — **10 specs** across `auth`, `booking`, `check-in`, `customer-account`, `mobile` at 390px, `onboarding`, and `tutorial`).

- **How to Run Tests Locally:**

```bash
# 1. Start local Redis and Supabase stack (requires Docker + Supabase CLI)
docker compose up -d redis
supabase start
supabase db reset

# 2. Static checks & unit tests
npm run typecheck
npm run lint
npm test
npm audit --omit=dev

# 3. Database catalog & RLS integration tests
supabase test db
npm run test:db

# 4. Production build & Playwright E2E smoke tests
npm run build
npm run test:e2e
```

- **Latest Test Report / Coverage Summary:**
  - Local `npm test` on `main` (`6085c35`): **319 / 319 passing** (93 suites, 0 failed, 0 skipped).
  - Full CI suite (typecheck, lint, 319 unit tests, `npm audit`, 6 pgTAP checks, 135 DB access/isolation tests, Next.js production build, and Playwright E2E smoke tests): [CI Run #48762172535 (Passing)](https://github.com/kemdav/Fides/actions/runs/48762172535).
- **Manual QA / Test Plan / Bug Tracker:**
  - GitHub Issues: `https://github.com/kemdav/Fides/issues`
  - Repository Technical Backlog: [`docs/KNOWN-ISSUES.md`](../docs/KNOWN-ISSUES.md)
  - Jira Software Cloud: [`CPG` Project](https://peteros.atlassian.net/browse/CPG) · [Board](https://peteros.atlassian.net/jira/software/projects/CPG/boards)
- **Known Limitations / Explicitly Cut Scope:**
  - **No SMS Notifications (Intentional Cut Scope — `F24`):** SMS alerts are excluded due to per-message gateway cost; notifications are delivered via transactional email and the in-app notification center.
  - **BIR Reports Are Internal Worksheets Only (`F12`, SPMP Out-of-Scope):** BIR-formatted books and customer receipts are operational calculation summaries without accredited BIR e-filing, official receipt numbering, or automated tax submission.
  - **Online Payment Gateway:** Direct third-party payment gateway checkout (e.g., Stripe/PayMongo live capture) is scoped out; payments are logged and verified manually within the merchant/admin workflows.
  - **Partially Mocked / In-Progress UX Areas (`F15`, `F17`, `F19`, `F23`, `O8`):** Merchant Availability calendar views still reference demo shift templates for indefinite recurring schedules; customer review cards on Bella Vita Studio rely on browser-origin storage (`F19`); legal copy in `src/lib/legal/entity.ts` uses draft entity placeholders (`O8`).
  - **Hosted Ops & Security Follow-ups (`H1–H10`, `S1`, `S10`, `O3–O5`):** Tracked in [`docs/KNOWN-ISSUES.md`](../docs/KNOWN-ISSUES.md) — ensure hosted Supabase migrations, `REDIS_URL`, `CRON_SECRET`, Sentry DSN, and `UPTIME_ENABLED` are configured in Vercel/Supabase, and ensure legacy credentials in git history (`S1`, `S10`) remain revoked/rotated.

### v1.0 Scope Triage & Deferrals (SPMP / SRS Alignment)

| Item / ID | SPMP / SRS Alignment | Triage Decision for v1.0 | Tracking Key / Ref |
| --- | --- | --- | --- |
| Online Payment Gateway (PayMongo / Stripe) | SPMP §1.3 Out-of-Scope / SRS Future Integration | **Deferred post-v1.0** — manual payment logging & admin proof verification shipped instead | [`CPG-238`](https://peteros.atlassian.net/browse/CPG-238) |
| SMS Notifications (`F24`) | SRS Notification Channels | **Cut from v1.0** — replaced by transactional email (`mail_outbox`) + in-app notification center | [`KNOWN-ISSUES.md` (`F24`)](../docs/KNOWN-ISSUES.md) |
| Accredited BIR e-Filing / OR Numbering (`F12`) | SPMP Out-of-Scope / SRS Reporting | **Shipped as internal worksheets only** — BIR Sales/Receipts/Disbursements summaries without accredited OR/e-filing | [`KNOWN-ISSUES.md` (`F12`)](../docs/KNOWN-ISSUES.md) |
| Tenant Capability Enforcement on Exports/Publishing (`F9`) | SRS Business Verification | **Partial v1.0** — verification upload, admin review, and DB capability gating shipped; export/publish cross-checks deferred | [`KNOWN-ISSUES.md` (`F9`)](../docs/KNOWN-ISSUES.md) |
| Indefinite Recurring Availability & Resource Allocation (`F15`) | SRS Scheduling & Resources | **Partial v1.0** — dated shifts (12-week repeat), breaks, and closures shipped; recurring templates & resource allocation deferred | [`KNOWN-ISSUES.md` (`F15`)](../docs/KNOWN-ISSUES.md) |
| Storefront AI Concierge Live Persistence (`CPG-131`) | SRS Storefront Assistant | **Triaged (`High`)** — backend actions & Gemini integration built; drawer wiring or explicit cut under review | [`CPG-283`](https://peteros.atlassian.net/browse/CPG-283) |
| Merchant Reviews DB Moderation (`F19`) | SRS Reviews & Reputation | **Triaged (`High`)** — customer review submission & server actions built; merchant UI wiring to DB tracked | [`CPG-284`](https://peteros.atlassian.net/browse/CPG-284) |

---

## 6. Technical Project Management & Team Accountability

- **PM / Issue Tracking Board:** Jira Software Cloud ([`CPG` Board](https://peteros.atlassian.net/jira/software/projects/CPG/boards) · [`CPG` Project](https://peteros.atlassian.net/browse/CPG)) · GitHub Issues (`https://github.com/kemdav/Fides/issues`)
- **Sprint / Milestone History:** [Merged Pull Requests (`#1`–`#93`)](https://github.com/kemdav/Fides/pulls?q=is%3Apr+is%3Amerged) · [`main` Commit History](https://github.com/kemdav/Fides/commits/main)

### Risk, Blocker & Change Management Log

| Risk / Blocker | Category | Severity | Mitigation / Action Taken | Status & Ticket / PR |
| --- | --- | --- | --- | --- |
| Hosted DB migration drift & missing `REDIS_URL` (`H1–H8`) | Hosting / Infra | High | Staged migration runbook + `supabase db push --dry-run`; `REDIS_URL` required at prod startup with health/uptime checks | In Review — [`CPG-252`](https://peteros.atlassian.net/browse/CPG-252) |
| Uncommitted SQL dump & `subscription_invoices` RLS (`S1`, `S10`, `S12`) | Security | High | Added backup SQL `.gitignore` rules, narrowed `subscription_invoices` SELECT RLS to owners/admins via migration, flagged `S1`/`S10` credential rotation | In Review — [`CPG-285`](https://peteros.atlassian.net/browse/CPG-285) / [PR #97](https://github.com/kemdav/Fides/pull/97) |
| Gemini API latency & quota ceiling on storefront Concierge | API Quota / Latency | Medium | Enforced 3.0s timeout ceiling + rate limits (`limitByClient`) in `actions/concierge.ts`; drawer wiring tracked separately | Tracked — [`CPG-283`](https://peteros.atlassian.net/browse/CPG-283) |
| Third-party payment gateway & SMS per-message cost | Schedule / Cost | Medium | Cut SMS (`F24`) and deferred PayMongo (`CPG-238`) during scope triage; kept manual bank-transfer & payment logging | Deferred — [`CPG-238`](https://peteros.atlassian.net/browse/CPG-238) |
| Customer Overview cancel booking mutated local preview state only | Defect Triage | High | Wired Customer Overview cancel dialog to `cancelCustomerAppointmentAction` with error handling and inbox refresh | In Review — [`CPG-279`](https://peteros.atlassian.net/browse/CPG-279) / [PR #95](https://github.com/kemdav/Fides/pull/95) |
| Customer Overview QR pass used `FIDES-PREVIEW-` prefix | Defect Triage | High | Switched QR code payload to real `booking.id` matching optical check-in scanner | In Review — [`CPG-280`](https://peteros.atlassian.net/browse/CPG-280) / [PR #96](https://github.com/kemdav/Fides/pull/96) |
| `/customer/bookings` showed placeholder for non-`bella-vita` tenants | Defect Triage | High | Removed `bella-vita` guard so all tenants redirect cleanly to `/customer/appointments` | In Review — [`CPG-281`](https://peteros.atlassian.net/browse/CPG-281) / [PR #98](https://github.com/kemdav/Fides/pull/98) |
| `/[slug]/forgot-password` page used an unwired stub modal | Defect Triage | High | Replaced stub modal with live `ForgotPasswordFlow` (`sendResetCodeAction`, `verifyResetCodeAction`, `resetPasswordAction`) | In Review — [`CPG-282`](https://peteros.atlassian.net/browse/CPG-282) / [PR #99](https://github.com/kemdav/Fides/pull/99) |

### Release & UAT Coordination Tracker

| Milestone | Target Window | Owner(s) | Execution & Verification Plan |
| --- | --- | --- | --- |
| **v1.0.0 Production Launch & GitHub Release** | Wed, Dec 9 – Stabilization | Kem David (`kemdav`), Trixie Dolera (`nsfw-syntaxia`), Shan Raboy (`ShanRaboy11`) | Merge audit-blocker PRs (`#95`–`#99` + Dossier PR) through CI, verify `/api/health` & 4 persona demo accounts on live URL, tag `v1.0.0` release on `main`. |
| **External Target User Evaluation (3–5 Users)** | Wed, Dec 9 – Wed, Dec 16 | All team members (coordinated by PM & QA) | Share live URL, Pitch Video, Walkthrough Video(s), and Client Evaluation Form with 3–5 local service business owners/customers; log usability feedback in Jira (`uat-defect`). |
| **Cross-Team Peer UAT Compliance (9/9 Members)** | Thu, Dec 10 – Mon, Dec 14 | All 9 members listed below | Every team member completes thorough testing & Peer UAT Master Form submission for both other class teams before Mon, Dec 14, 11:59 PM. |
| **v1.1.0 Hotfix Cycle (CI/CD)** | Mon, Dec 14 – Wed, Dec 16 | Assigned feature owners | Triage top UAT findings into prioritized Jira `uat-defect` tasks, ship fixes via PRs with green CI checks, deploy to production, and tag `v1.1.0`. |

### Individual Contribution & Ownership Breakdown

| Team Member | Primary Role(s) | Core Modules / Features Owned | Representative PRs / Commits (Links) |
| --- | --- | --- | --- |
| **David, Kem Philip S.** (`kemdav`) | Project Manager & Systems Architect | Project governance & documentation (SPMP/SRS/SDD), Supabase Auth & client foundation, environment configuration fallbacks, release/branch integration | [PR #1](https://github.com/kemdav/Fides/pull/1), [PR #6](https://github.com/kemdav/Fides/pull/6), [Commit `121edea`](https://github.com/kemdav/Fides/commit/121edea) |
| **Raboy, Shan Michael V.** (`ShanRaboy11`) | Lead Developer | Conflict-free scheduling & availability engine, Staff & Permissions RBAC, QR Check-In PWA, Storefront publish gate, Service categories, Production observability & logging, Customer 2FA & guided tutorials | [PR #28](https://github.com/kemdav/Fides/pull/28), [PR #57](https://github.com/kemdav/Fides/pull/57), [PR #88](https://github.com/kemdav/Fides/pull/88), [PR #90](https://github.com/kemdav/Fides/pull/90) |
| **Dolera, Trixie T.** (`nsfw-syntaxia`) | UI/UX Designer & Full-Stack / Security & DevOps | Global landing page, Admin portal UI & backend (tenants, plans, billing, support, verification), Customer booking/notifications/DPA privacy backend, Tenant subdomain routing, CI/CD, RLS & E2E tests | [PR #47](https://github.com/kemdav/Fides/pull/47), [PR #86](https://github.com/kemdav/Fides/pull/86), [PR #91](https://github.com/kemdav/Fides/pull/91), [PR #93](https://github.com/kemdav/Fides/pull/93) |
| **Pacres, John Emmanuel O.** (`JohnEmmanuelPacres`) | Supporting Developer (Backend & Merchant Operations) | Website Settings & Setup Wizard, Subscription Settings & invoice PDFs, Walk-ins & Waiting List, Customer Registry, BIR Books & Reports backend, Inquiries Inbox, Booking rules, AI Concierge backend | [PR #27](https://github.com/kemdav/Fides/pull/27), [PR #33](https://github.com/kemdav/Fides/pull/33), [PR #66](https://github.com/kemdav/Fides/pull/66), [PR #89](https://github.com/kemdav/Fides/pull/89) |
| **Macatual, Gio Christian D.** (`WATRM3LON`) | UI/UX Designer & Frontend Developer | Merchant Dashboard frontend (Reports & BIR, Availability & Resources, Inquiries, Notifications, Profile Account, Dashboard Tutorial) and Customer Portal frontend (Overview, Confirmation QR, Appointments, Receipts) | [PR #50](https://github.com/kemdav/Fides/pull/50), [PR #59](https://github.com/kemdav/Fides/pull/59), [PR #81](https://github.com/kemdav/Fides/pull/81), [PR #92](https://github.com/kemdav/Fides/pull/92) |
| **Duran, Excel Joseph F.** (`nasatap`) | Supporting Developer (Storefront & Payments) | Public storefront pages (About, Contact, Services, Appointments), Booking Portal backend, Packages & Service Add-ons, Payments UI & backend, Customer ratings & reviews | [PR #12](https://github.com/kemdav/Fides/pull/12), [PR #34](https://github.com/kemdav/Fides/pull/34), [PR #64](https://github.com/kemdav/Fides/pull/64), [PR #78](https://github.com/kemdav/Fides/pull/78) |
| **Eupinado, Maica C.** (`Cayla07`) | UI/UX Designer & Frontend Developer | Booking Portal Services frontend, Customer Login frontend, AI Concierge Chatbot UI (`CPG-131`), Customer Profile frontend, Post-booking storefront routing | [PR #38](https://github.com/kemdav/Fides/pull/38), [PR #46](https://github.com/kemdav/Fides/pull/46), [PR #62](https://github.com/kemdav/Fides/pull/62), [PR #73](https://github.com/kemdav/Fides/pull/73) |
| **Costan, Janroe R.** (`J4NN-30R`) | Quality Assurance & Full-Stack Contributor | Full Tenant Authentication & Account Creation flow, Progressive Business Verification & Multi-Branch Management, Storefront missing image fixes, QA verification | [PR #17](https://github.com/kemdav/Fides/pull/17), [PR #60](https://github.com/kemdav/Fides/pull/60), [PR #70](https://github.com/kemdav/Fides/pull/70) |
| **See, Shann Kevin P.** (`MagnusR3d1`) | Quality Assurance | Security/RLS boundary audits, RBAC verification, UAT & optical QR check-in testing, About/Contact & Tenant Auth integration commits | [Commit `6c7640c3`](https://github.com/kemdav/Fides/commit/6c7640c3) ([PR #12](https://github.com/kemdav/Fides/pull/12)), [Commit `b4887cd3`](https://github.com/kemdav/Fides/commit/b4887cd3) ([PR #17](https://github.com/kemdav/Fides/pull/17)) |

---

## 7. Pre-Submission Checklist (Team Sign-Off)

- [ ] **Live production URL is publicly accessible and tested in an incognito browser.** *(Verify `https://fides-swart.vercel.app` and `/api/health` after confirming hosted `H1–H6` env/DB steps in `docs/KNOWN-ISSUES.md`.)*
- [ ] **All demo accounts work and have realistic seed data pre-loaded.** *(Verify live hosted accounts match Section 1 credentials before submission.)*
- [ ] **Pitch video (2–3 min) and Walkthrough video(s) stream properly with open view permissions.** *(Pending final upload & links in Section 2.)*
- [ ] **Every team member has a narrated segment in the walkthrough video(s).** *(Pending final walkthrough timestamps & narrator assignments in Section 2.)*
- [ ] **No hardcoded API keys, `.env` files, or secrets exist in the repository history.** *(`.env.local` is gitignored; note `docs/KNOWN-ISSUES.md` `S1` & `S10` require confirming legacy credentials in git history are revoked/rotated.)*
- [x] **CI/CD pipeline runs cleanly and deploys automatically from the repository.** *(Verified: CI Run `#48762172535` passed and Vercel Production deployment `8468390285` succeeded on `main`.)*
