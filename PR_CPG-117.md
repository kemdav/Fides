# CPG-117: Customer account, one sign-in page per business, and two-step sign-in

Branch: `CPG-117-Customer-Profile-Page` → `main`

8 commits (+ 1 small uncommitted fix, see "QA result"), 96 files (+1,401 / −1,412) against the branch point, 2 migrations.

## Summary

Four things ship together:

1. **Customer My Account is real.** `/[slug]/customer/account` now loads and saves the signed-in customer's profile, photo, authenticator app and active sessions. Before this it was a browser-only preview that reset on reload.
2. **Profile photos and names show in both sidebars** (customer and merchant), and the initials match the account page.
3. **The "Rate your visit" card runs on real data** and shows on every customer page until its "x" is pressed.
4. **Sign-in is consolidated.** Only two sign-in pages remain: `/[slug]/login` (owner, staff, customer) and `/admin/login`. Everything else routes to one of them or to the right dashboard. Owners, staff and customers with an authenticator app are asked for a 6-digit code at sign-in.

## Description

### 1. Customer account page (`/[slug]/customer/account`)

Follows `docs/ARCHITECTURE.md`: the action authenticates, validates with zod and returns one result shape; the service holds the rules; the queries file holds every Supabase call.

| Layer | File | Role |
|---|---|---|
| Action | `src/app/actions/customer-account.ts` | One wrapper: validates the workspace slug, confirms the signed-in user holds the customer record of that business, rate limits, validates input, runs the work, refreshes the customer portal layout (so the sidebar updates). |
| Service | `src/features/customer-account/service.ts` | `requireCustomer`, `loadCustomerAccount`, profile, photo (checks the file's real signature), sign out one device, sign out other devices. |
| Queries | `src/features/customer-account/queries.ts` | All Supabase calls: customer row, photo bucket, authenticator status, session functions. |
| Schema | `src/features/customer-account/schema.ts` | zod rules: name, phone (`+63` + 10 digits, optional), birthday (a real date, not in the future, optional), address (max 200), photo, session id. |
| Page | `src/app/(site)/[slug]/customer/account/page.tsx` | Loads server-side. Signed out → customer sign-in. No customer record → 404. |

**Behaviour**

| Feature | How it works |
|---|---|
| Profile | Name, phone, birthday and address are saved on the customer's own record at that business (existing `customers_self_update` RLS). The sign-in email is shown read-only with a Verified pill, because it must match the auth account. |
| Photo | Private bucket, one file per user (`<uid>/photo`), read through a signed URL. |
| Feedback | Every success opens the shared success modal (same as the merchant page). |
| Layout | Two columns like the merchant page: Profile Information, then Sign-in & Security and Active Sessions. No business verification, as requested. |

**Security notes**
- The tenant is derived from the slug and the session, never taken from the client.
- The customer record is found by `profile_id = auth user`, and the update is also filtered by `profile_id`, so one customer cannot edit another.
- The photo path is built from the user id.

### 2. Authenticator app (customer account)

- **Set up / turn off** reuse the merchant dialogs. Those dialogs now take callbacks instead of calling merchant actions directly (`authenticator-dialogs.tsx`; the merchant `account-security.tsx` passes its own actions; merchant behaviour unchanged, re-tested).
- The customer actions reuse the merchant authenticator service functions (`startAuthenticatorSetup`, `confirmAuthenticator`, `disableAuthenticator`). Turning it off needs the current password. Rate limited to 10 attempts per 15 minutes per user (5 for the password check).

### 3. Active sessions panel

- Lists the devices signed in to the account: "This device" first (Current session pill, "Active now"), then others with a last-active time in Manila time. Each other device has **Sign out**, with a confirmation dialog. **Sign out other devices** appears only when others exist.
- Device names come from `src/lib/auth/device-label.ts` ("Chrome on Windows", "Safari on iOS"). It tells Edge from Chrome, iPhone from Mac and Android from Linux. Unit tested.
- Supabase does not expose `auth.sessions` to the API, so the migration adds two `SECURITY DEFINER` functions (see Database).
- A signed-out device keeps working until its current access token expires, up to about an hour. The dialogs say so.

### 4. Sidebar photo and name

- New `GET /api/account-photo?audience=merchant|customer` returns only the signed-in person's own photo (JPG/PNG/WebP only, `no-cache`, `nosniff`). Logic is in `src/features/account-photo/`.
- New `SidebarAvatar` draws the initials and puts the photo on top; it falls back to the initials on error. `DashboardSidebarFooter` uses it, so **no merchant page needed changes**. After an upload the avatar reloads at once through a window event.
- Account-page avatars now use the sidebar colours (solid `burnt`, white text), and both use `getInitials`.
- **Merchant name consistency:** editing the name on the account page used to save only to auth metadata, while other pages read `profiles.full_name` or the auth `full_name`. Saving now writes all three, and refreshes every workspace dashboard page.

### 5. "Rate your visit" card

- `getCustomerDashboardData` now returns `reviewPrompt`: the newest **completed visit from the last 30 days with no review**. Customers can already read their own reviews (`reviews_customer_read_own`).
- `customer-review-experience.tsx` was rewritten: it shows on **every customer page**, only the **x** dismisses it ("Not now" was removed), and it persists across navigation and reloads. The dismissal is remembered per visit in the browser (localStorage), so a later completed visit prompts again.
- Stars or **Rate visit** open the dialog, which submits through the existing `submitCustomerReviewAction` (checks ownership, completed status, one review per visit). Success toast "Your review is pending moderation"; "already reviewed" closes the card. Comment limit follows the backend (500).
- Removed now-unused code: `customer-review-visit.ts` and the old `CustomerReviewAction` button.
- Note: the customer portal renders nothing for a business whose website is not published (existing behaviour), so test with a published business such as `bella-vita`.

### 6. One sign-in page per business

**Kept:** `/[slug]/login` (owner, staff, customer; `?audience=customer` for the customer view) and `/admin/login`.

**Removed:** `/login` (owner-only page and its components), the `/dashboard/*` and `/tenant-dashboard` redirect stubs, the "Find your workspace" screen on `/staff-access` (invitation acceptance stays; without an invitation it shows a 404), the owner-only `login` action, and `lib/validations/auth.ts`.

**Routing**
- Signed out on a protected workspace page → `/[slug]/login?redirect=…` (about 20 page-level redirects and the proxy updated).
- Signed in on `/[slug]/login` → forwarded to the person's dashboard (owner/staff → `/[slug]/dashboard`, customer → `/[slug]/customer/dashboard`). Someone on the customer sign-in link who is signed in as staff still sees the existing notice. Logic: `findSignedInDestination` in `features/workspace-login`.
- Old `/login`, `/dashboard/*`, `/tenant-dashboard` links: on a business address they map to that business; otherwise a signed-in owner/staff member goes to their workspace dashboard and everyone else to `/` (`legacyDestination` in `lib/supabase/middleware.ts`).
- Logout, the auth callback and the staff email-change page return to the right workspace sign-in, or `/` when none is known.
- **Emails:** approval, billing reminder, and outbox billing/plan-price emails used to link to `/login`. They now link to the owner's own `/[slug]/login`, looked up when sent (`getTenantSlugById`).
- Docs updated: `README`, `ARCHITECTURE` (new "Sign-in pages" row), `ENVIRONMENT`, `FRONTEND` (route table), `KNOWN-ISSUES` (A7 removed), and `robots.ts`.

### 7. Two-step sign-in (owner, staff, customer)

1. Password and workspace access are checked first.
2. If the account has a verified authenticator app and no code was sent, the server saves **no session** and replies "code needed". The page shows the **Two-step verification** card (6 digit tiles, submits on the sixth digit; "Not you? Use a different account" is a quiet text link, clearly distinct from the main button).
3. The code step re-sends the email, password and code. The server re-checks the password, verifies the code, and only then saves the session, which is already `aal2`.

There is never a half-signed-in (`aal1`) cookie, so someone with only the password cannot skip the code step. The code step is rate limited (10 per 15 minutes per email and IP). Accounts without an authenticator sign in exactly as before. Admin sign-in is unchanged.

### 8. Database (2 migrations, forward-only)

| Migration | What |
|---|---|
| `20261209020000_customer_account_profile.sql` | `customers.address` (nullable, max 200) with update grant; private `customer-account-photos` bucket (2 MB, JPG/PNG/WebP) with read/upload/replace policies limited to `<uid>/photo`. |
| `20261209060000_own_session_functions.sql` | `list_own_sessions()` and `revoke_own_session(uuid)`: `SECURITY DEFINER`, `search_path = ''`, execute revoked from `public`/`anon`, granted to `authenticated`. They only return or delete the caller's sessions, and `revoke_own_session` refuses the current session. |

`src/types/database.types.ts` was edited by hand for `customers.address` and the two functions (see Known gaps).

## Known gaps / follow-ups

- **Merchant Reviews page still reads a demo browser store** (and only for the `bella-vita` workspace). Reviews customers now submit are saved in the database as `pending`, but merchants cannot see or moderate them yet. This is the main follow-up.
- Owners and staff now need their workspace address (`/[slug]/login`): there is no page where someone types a workspace slug, and the home page has no login link.
- Applicants awaiting approval no longer have a sign-in page; changes-requested applicants use the private link from their email.
- The dismissal of the rating card is per browser, not per account.
- No recovery codes for lost authenticator apps (an admin removes the factor in Supabase).
- Changing the password still re-signs-in with the password alone (existing flow).
- `revalidatePath("/dashboard…")` calls in several actions now point at routes that no longer exist (harmless).
- Possibly unused after this work, not removed: `openOwnUpdatePath`, `getAccountAccess`, and the `NOT_OWNER` / `CHANGES_REQUESTED` messages.
- Regenerate `database.types.ts` after applying the migrations, to replace the hand edit.

---

## QA result

QA was run against the local stack (Supabase + dev server) with throwaway users that were deleted afterwards. 81 automated checks drove the **real server actions and pages over HTTP**: sessions for owner, staff, customer, with and without an authenticator, plus a user with no access. **81 of 81 pass.** Static gates also pass: `npm run typecheck`, `npm run lint` (0 warnings), `npm test` (242), `npm audit --omit=dev` (0 vulnerabilities).

### What QA found and fixed

| Finding | Status |
|---|---|
| The server accepted a **future birthday** (only the date picker blocked it). | **Fixed** in `features/customer-account/schema.ts` ("Choose a date that is not in the future"). **Uncommitted: commit it before merging.** |

### Verified by automated QA

| Area | What was proven |
|---|---|
| Two-step sign-in | For owner, staff and customer: password step returns "code needed" and sets **no session cookie**; a wrong code is refused with no session; the right code signs in and lands on the right dashboard (`/{slug}/dashboard`, `/{slug}/customer/dashboard`). Accounts without an authenticator sign in with no extra step. A wrong password never mentions an authenticator. An account with no access is refused. The code step is rate limited (11th attempt blocked). |
| Forwarding | Signed-in owner, staff and customer opening `/{slug}/login` are sent to their own dashboard; a user with no access still sees the sign-in page. |
| Customer account | Real data renders; signed-out redirect to customer sign-in; no-customer-record 404. Profile save persists; name, 9-digit phone, phone with letters, future birthday and 201-character address are each rejected with a field error; optional fields clear to empty; an owner cannot edit a customer's profile. |
| Photo | PNG upload persists and `/api/account-photo` returns the identical bytes; a fake `.png`, a text file and a file over 2 MB are refused; another user and the other audience get 404; signed out is 401; bad audience is 400. Merchant photo works the same way. |
| Authenticator | Customer: start returns QR/key; wrong code refused; right code enrols and the page shows "Enrolled"; wrong password refused on turn-off; right password turns it off and the page shows "Set up". Merchant setup/confirm/turn-off still work after the dialog refactor. |
| Sessions | This device and the second sign-in are listed; the current device cannot be signed out from the list; signing out another device removes exactly that session; "sign out others" leaves only the current one and the panel says no other devices; a customer cannot sign out someone else's session. |
| Names | Merchant profile save writes `profiles.full_name`, auth `full_name` and the account metadata, and the Overview page shows the new name. |
| Rating card | The prompt data is on every customer page for a recent completed visit, absent for a 45-day-old visit, saved as a `pending` review on submit, refused on a second submit (conflict), refused for another business's tenant id, and gone from every page once reviewed. |
| Routing | Signed-out dashboard URLs redirect to `/{slug}/login?redirect=…`; signed-out `/login`, `/dashboard`, `/dashboard/appointments`, `/tenant-dashboard` go to `/`; an owner is forwarded to their own workspace dashboard (including the sub-path); a customer on an old link goes to `/`; `/staff-access` with no invitation is a 404, with a bad invitation shows the unavailable message, with a valid one shows the setup form, and `?workspace=` forwards to that sign-in; `/admin` goes to `/admin/login`; logout returns to `/{slug}/login`. |
| Database | `customers.address` exists; both photo buckets are private; `anon` cannot execute the session functions; migrations applied locally. |
| Merge with `main` | `origin/main` moved ahead (see finding 1). A trial merge in a throwaway worktree had **no conflicts**, `tsc` was clean, **245 tests pass**, and lint of the touched folders was clean. |

### Not verified (no browser available; needs a person)

- Look and feel at desktop and 390px: no horizontal scroll, text size, focus rings.
- Two-step card behaviour: the sixth digit submits by itself, the button is disabled until six digits, tiles clear and refocus after a wrong code, "Not you? Use a different account" looks different from the main button and resets the form.
- Dialog behaviour: Escape and the x, focus return to the opener, controls disabled while saving; the success modal and the rating card's display and its "x" (the data side is verified).
- Sidebar avatar: image shown in the sidebar and immediate refresh after upload (the photo endpoint and the name sync are verified).
- Delivery of the approval and billing emails and the link in them (the link is built by a one-line function, covered by typecheck only).
- Forgot-password from the business sign-in returning to the same page.

### Review findings and risks

| # | Area | Finding | Severity | Suggested action |
|---|---|---|---|---|
| 1 | Merge | `origin/main` is **17 commits ahead** of this branch's base (`29069f9` → `c8adfc5`, 39 files, including 3 migrations). It merges without conflicts and compiles, but the branch must be rebased/merged before release. Main's newest migration `20261209110536_mail_kinds_together.sql` is **later** than ours (`20261209060000`), so on a database that already has main's migrations, ours must be applied with `supabase migration up --include-all`. | High (process) | Rebase, re-run the checks, apply with `--include-all` where needed. |
| 2 | Reviews | Submitted reviews are not visible to merchants (demo store). | High (product) | Merge only if the team accepts the gap, or connect the merchant page next. |
| 3 | Emails | Approval and billing emails now **fail** if the tenant slug cannot be found, or if no service-role key is configured. Billing mail is retried by the outbox; approval shows a warning in admin. | Medium | Confirm `SUPABASE_SERVICE_ROLE_KEY` is set in every environment before merge. |
| 4 | Routing | Owners and staff without their workspace link have no way to find it. | Medium (product) | Decide on a lookup or a login link on the home page. |
| 5 | Security | The code step re-sends the password from the page (kept in memory only until sign-in ends). Chosen so that no `aal1` cookie ever exists. | Low | Acceptable; noted for the security review. |
| 6 | Security | Signed-out devices stay valid until their access token expires (up to about an hour). | Low | Documented in the UI. |
| 7 | Architecture | Customer actions import the merchant authenticator service directly (cross-feature deep import); notifications and tenants services import `lib/supabase/queries`, which pulls in `next/headers` transitively. | Low | Move to a shared module in a follow-up. |
| 8 | Data | Merchants whose sidebar name differs from their account-page name are only aligned after their next profile save. If the `profiles` update fails after the auth update succeeds, the save reports an error although the auth metadata changed. | Low | No backfill included. |
| 9 | Performance | The sidebar avatar is requested with `no-cache`, so the merchant sidebar re-fetches the photo on every page navigation. | Low | Add validators if noticeable. |
| 10 | Types | `database.types.ts` was edited by hand. | Low | Regenerate. |
| 11 | UX | `/staff-access` without an invitation returns the 404 page with HTTP 200 (streamed by `loading.tsx`). | Cosmetic | None. |

---

## Checklist

`[x]` = proven by the automated QA run above. `[ ]` = still needs a person (browser, email inbox) or an action before merge. Run the manual items at 1280px and 390px.

### A. Two-step sign-in (owner, staff, customer)

- [x] Owner with an authenticator: password → code needed (no session) → correct code → `/{slug}/dashboard`.
- [x] Staff with an authenticator: same flow → `/{slug}/dashboard`.
- [x] Customer with an authenticator: same flow → `/{slug}/customer/dashboard`.
- [x] Wrong code is refused and the user is **not** signed in; no session cookie exists between the two steps.
- [x] Wrong password shows the normal message and never reveals whether the account has an authenticator.
- [x] An account **without** an authenticator signs in with no extra step, for all three roles.
- [x] The code step is rate limited (11th attempt blocked).
- [x] A signed-in user opening `/{slug}/login` is forwarded to their dashboard; a user with no access still sees the form.
- [x] An account with no access to the workspace is refused.
- [ ] **Manual (UI):** the sixth digit submits by itself; "Verify and sign in" is disabled until six digits; a wrong code clears the tiles and refocuses the first one.
- [ ] **Manual (UI):** "Not you? Use a different account" returns to an empty form and looks clearly different from the main button.
- [ ] **Manual (UI):** `/admin/login` renders and works as before (renders: verified; full admin sign-in not exercised).

### B. Customer My Account (`/{slug}/customer/account`)

- [x] Signed out → customer sign-in; signed in without a customer record → 404 page.
- [x] The page loads real data (name, email, sections).
- [x] Profile save persists; empty name, 9-digit phone, phone with letters, future birthday and 201-character address are each rejected with a field error; optional fields can be cleared.
- [x] Photo: valid PNG saved and served unchanged; fake image, non-image and over-2 MB files refused.
- [x] Authenticator: set up → "Enrolled"; wrong code refused; turn off needs the right password → "Set up" again.
- [x] Active Sessions: current device listed and not removable; other device signed out individually; "Sign out other devices"; empty state; cannot touch another user's session.
- [ ] **Manual (UI):** the success modal appears after each action; the sidebar name updates without a reload.
- [ ] **Manual (UI):** the Sessions card shows a clear message if the list cannot be loaded.
- [ ] **Manual (UI):** dialogs close with Escape and the x, focus returns to the button that opened them, nothing is clickable while saving.
- [ ] **Manual (UI):** 390px: no horizontal scroll, labels visible.

### C. Sidebar photo and names (customer and merchant)

- [x] Photo endpoint: own photo only, 401 signed out, 400 bad audience, merchant and customer photos kept separate.
- [x] Changing the merchant name changes `profiles`, auth `full_name` and the account metadata, and the Overview page and account page show it.
- [ ] **Manual (UI):** the photo appears in the customer sidebar and in the merchant sidebar on every dashboard page, and the avatar refreshes right after an upload.
- [ ] **Manual (UI):** initials in the sidebar and on the account page are identical, with the same solid orange avatar.

### D. "Rate your visit" card

- [x] Prompt data is present on every customer page for a completed visit from the last 30 days with no review.
- [x] No prompt for a visit older than 30 days.
- [x] Submitting saves a `pending` review; submitting again is refused; another business's tenant id is refused; the prompt disappears from every page afterwards.
- [ ] **Manual (UI):** the card is visible on every customer page, stays after navigating and reloading, and stays gone after pressing the **x** ("Not now" no longer exists).
- [ ] **Manual (UI):** stars and "Rate visit" both open the dialog; the success toast appears; at 390px the card does not cover the page content.

### E. One sign-in page and routing

- [x] Signed-out dashboard URLs redirect to `/{slug}/login` with a redirect back.
- [x] `/login`, `/dashboard`, `/dashboard/appointments`, `/tenant-dashboard`: signed out → `/`; owner → own workspace dashboard (sub-path kept); customer → `/`.
- [x] `/staff-access`: no invitation → 404; invalid → unavailable message; valid → setup form; `?workspace=` → that workspace's sign-in.
- [x] `/admin` → `/admin/login`.
- [x] Logout returns to `/{slug}/login`.
- [ ] **Manual:** an approval email and a billing email each open `/{slug}/login` for that business.
- [ ] **Manual (UI):** Forgot-password from the business sign-in works and returns to the same sign-in page.

### F. Merge gates

- [x] `npm run typecheck`, `npm run lint` (0 warnings), `npm test` (242), `npm audit --omit=dev` (0) pass on this branch.
- [x] A trial merge with `origin/main` (`c8adfc5`) has no conflicts, compiles, and passes 245 tests.
- [x] Local database: `customers.address` exists, both photo buckets are private, `anon` cannot execute the session functions.
- [ ] **Commit the birthday fix** (`src/features/customer-account/schema.ts`), which is currently uncommitted.
- [ ] **Rebase or merge `origin/main` into this branch**, then re-run typecheck, lint and tests on the result.
- [ ] Migrations applied **before** the app is deployed: `20261209020000_customer_account_profile.sql`, then `20261209060000_own_session_functions.sql`. Use `--include-all` if the target already has main's `20261209110536_mail_kinds_together.sql`.
- [ ] In the target database, re-check: `customers.address` exists; both photo buckets are private; `list_own_sessions` and `revoke_own_session` are not executable by `anon`.
- [ ] Hosted Supabase has TOTP multi-factor turned on (Authentication → Multi-Factor).
- [ ] `SUPABASE_SERVICE_ROLE_KEY` and `NEXT_PUBLIC_SITE_URL` are set in the target environment.
- [ ] No secrets in the diff.

### G. Accepted gaps (tick when the team has agreed, or a ticket exists)

- [ ] Merchants cannot yet see or moderate the reviews customers submit (the merchant Reviews page still uses a demo store).
- [ ] There is no workspace finder: owners and staff need their `/{slug}/login` address.
- [ ] No recovery codes for a lost authenticator app.
- [ ] The rating card dismissal is per browser, not per account.

### H. Rollback

- [ ] Revert the merge commit to roll the app back. Both migrations only add things (a nullable column, a bucket, two functions), so they can stay; the old app does not read them.
