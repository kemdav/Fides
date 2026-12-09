# CPG-215: Merchant account backend and per-business 404 page

Branch: `CPG-215-Management-Profile` → `main`

## Summary

Connects the merchant dashboard **My Account** page (`/[slug]/dashboard/account`) to Supabase, so profile edits, photo upload, password change, sign-out of other devices and authenticator app setup persist. Before this the screen was a browser-only preview that reset on reload.

Also adds a **404 page for each business** that uses the business's own palette and logo or initials, so a wrong address under `/[slug]/…` no longer falls through to the global Fides 404.

## Description

### 1. Merchant account backend

Follows the layering in `docs/ARCHITECTURE.md`: the server action authenticates, validates with zod and returns one result shape; the service holds the rules; the queries file holds every Supabase call.

| Layer | File | Role |
|---|---|---|
| Action | `src/app/actions/merchant-account.ts` | One shared wrapper checks the workspace slug, confirms the user is signed in and belongs to that workspace, validates the input, runs the work, then refreshes the account page. |
| Service | `src/features/merchant-account/service.ts` | `loadAccount`, profile, photo (checks the file's real signature), password, sessions, authenticator start, confirm and disable. |
| Queries | `src/features/merchant-account/queries.ts` | All Supabase and Auth calls. |
| Schema | `src/features/merchant-account/schema.ts` | zod rules for profile, photo, password and authenticator code. |
| Migration | `supabase/migrations/20261208190900_merchant_account_profile.sql` | Private `merchant-account-photos` bucket (2 MB, JPG, PNG, WebP) with RLS so a user can read, upload and replace only their own `<uid>/photo`. |
| Config | `supabase/config.toml` | Turns on `[auth.mfa.totp]` enroll and verify for local development. |

**Behavior**

| Feature | How it works |
|---|---|
| Profile (name, phone, timezone) | Saved in Supabase Auth user metadata. Phone is optional and kept as `+63` plus exactly 10 digits, the same rule as customer registration and Website Settings. |
| Photo | Private bucket, read through a signed URL (1 hour). |
| Password | Current password required. The new one must meet the same five rules as customer registration and differ from the current one. Rate limited to 5 tries per 15 minutes per user. |
| Sign out other devices | Supabase `signOut({ scope: "others" })`. |
| Authenticator: set up | Starts enrollment, shows a QR code and key, then checks the 6-digit code. An abandoned setup is cleared on the next start. Rate limited to 10 tries per 15 minutes per user. |
| Authenticator: turn off | Requires the current password, checked on a separate client so the real session is untouched. The factor is deleted server-side with the admin client, because a session without the second step cannot remove its own verified factor. |

**Security notes**
- The workspace and role are re-checked on the server through the shared `resolveTenantAccess`. Nothing from the client is trusted.
- The photo path is derived from the user id, so a user cannot choose another path.
- Passwords and codes are never logged, returned or placed in a URL.
- The service role is used only after the password is verified for the same user.

### 2. Merchant account UI

- **Password dialog:** the requirements checklist appears as the user types and hides once every rule passes. A success modal confirms the change.
- **Edit profile:** the phone field has a fixed `+63` prefix and accepts digits only, up to 10, with paste cleanup.
- **Authenticator setup:** two steps. Step 1 shows the QR code and the setup key in groups of four. Step 2 shows six digit tiles that check the code as soon as it is complete, with a Confirm button as a fallback. A wrong code clears the tiles and refocuses the first one.
- **Feedback:** every successful action opens the shared success modal instead of a toast. Buttons keep their labels while working and the loading screen shows instead.
- **Shared components touched:**
  - `MascotLoadingDialog` shows the dashboard loading screen (business logo or initials and name) inside a workspace. The fox card remains outside a workspace.
  - `CustomerVerificationCode` gained optional `label` and `hideLabel` props.

### 3. Per-business 404 page

- `src/app/(site)/[slug]/not-found.tsx` and `src/components/storefront/tenant-not-found.tsx`: the page, with `noindex`. It uses the business palette tokens, the logo or initials tile, and the business name in the same style as the dashboard loading screen. No fox. It links to Back to home, Browse services, About, Book now and Contact.
- `src/app/(site)/[slug]/[...missing]/page.tsx`: a catch-all that calls `notFound()`, so unknown addresses under a business render the business 404.
- An unknown business name still gets the global Fides 404, because there is no business to style it with.

## Known gaps (recorded in `docs/KNOWN-ISSUES.md`, F16)

- **Sign-in does not ask for the authenticator code yet.** Workspace login and owner login do not challenge for it, and merchants have no recovery codes (admin has both). Enrolling does not yet protect sign-in. Do not promote the feature until both exist.
- Hosted Supabase needs Authentication → Multi-Factor → TOTP switched on (KNOWN-ISSUES H9). Without it, setup shows "Authenticator setup is unavailable right now."
- The sessions card shows only "This device". Supabase has no API to list other sessions.
- No automated tests for the account service yet. The test runner cannot resolve the `@/` alias used in the feature files.
- Profile name and phone live in Auth metadata. A table with RLS is possible later if other pages need them.
- The business 404 returns HTTP 200, not 404. Next.js keeps 200 once the loading screen has started streaming. The page is still `noindex`.
- The 404 only shows for published storefronts. An unpublished one shows the existing "We'll be back soon" page for any non-workspace address.

## How to test

1. `supabase start`, then `supabase migration up --local`. Restart the stack so the MFA setting loads.
2. `npm run typecheck`, `npm run lint`, `npm test`.
3. Sign in as a merchant and open `/[slug]/dashboard/account` (see the QA checklist below).
4. For the 404, open `/[slug]/typo` for a published business, and a wrong business name such as `/no-such-business`.

**Verification status**
- Typecheck passes. Lint is clean for the account and 404 files. Full `npm run lint` still has existing errors in storefront files outside this change.
- Unit tests pass (196).
- Not yet done: a manual browser pass of every screen at desktop and 390px.

---

## QA review

### Scope
Merchant account screen (profile, photo, password, sessions, authenticator) and the per-business 404 page.

### Test environment
- Local Supabase with TOTP enabled and all migrations applied, including `20261208190900`.
- A merchant account (owner, admin, receptionist or staff) in a published workspace.
- A real authenticator app (Google Authenticator, Authy or 1Password).
- Desktop width and 390px.

### Test cases

**Access**
- [ ] Signed-out visit to `/[slug]/dashboard/account` redirects to sign-in.
- [ ] A user from another workspace cannot load or change the account.
- [ ] An unknown slug shows the global 404.

**Profile**
- [ ] Name is required and limited to 120 characters.
- [ ] Phone field shows a fixed `+63` prefix, accepts digits only, and stops at 10 digits.
- [ ] Letters and symbols typed or pasted are rejected. Pasting `0917…`, `+63917…` and `917…` gives the same 10 digits.
- [ ] Phone left empty saves without error. Fewer than 10 digits shows "Enter 10 digits after +63."
- [ ] Timezone change saves.
- [ ] After saving, the success modal opens and the values persist after reload.

**Photo**
- [ ] JPG, PNG and WebP up to 2 MB upload and show after the page refreshes.
- [ ] A file over 2 MB is rejected with a clear message.
- [ ] A renamed non-image (such as `.txt` saved as `.jpg`) is rejected.
- [ ] The loading screen shows while uploading, then the success modal opens.
- [ ] Another user cannot read this photo (private bucket).

**Password**
- [ ] The requirements checklist appears on the first typed character and hides when all five rules pass.
- [ ] Wrong current password shows an error and does not change the password.
- [ ] New password equal to the current one is rejected.
- [ ] Mismatched confirmation is rejected.
- [ ] A valid change opens the success modal, and the new password works at the next sign-in.
- [ ] More than 5 attempts in 15 minutes shows the rate-limit message.

**Sign out other devices**
- [ ] The confirmation dialog explains what happens.
- [ ] After confirming, a second signed-in browser is signed out when its token expires. This device stays signed in.
- [ ] The success modal opens.

**Authenticator app**
- [ ] With none enrolled, the row shows only the title and **Set up** (no "Not enrolled" label).
- [ ] Step 1 shows the QR code and key. The QR code scans in a real app and the account appears as Fides.
- [ ] **Next** goes to the six tiles. **Back** returns to the same QR code and key.
- [ ] Typing, backspace, arrow keys and pasting a full code all work in the tiles.
- [ ] A wrong code clears the tiles, refocuses the first tile and shows the error.
- [ ] A correct code checks immediately and opens the "Authenticator App Enabled" modal. The row then shows "Enrolled" and **Turn off**.
- [ ] Starting setup twice and closing in between does not leave a stuck factor.
- [ ] **Turn off** asks for the current password. A wrong password shows an error. A correct one removes the app and opens the success modal.
- [ ] With TOTP disabled in Supabase, setup shows "Authenticator setup is unavailable right now."

**Loading and feedback**
- [ ] Buttons never change their text while working.
- [ ] The dashboard loading screen (business logo or initials and name) shows during each request, and Escape does not dismiss it.

**Business 404**
- [ ] `/[slug]/typo` and `/[slug]/anything/deeper` show the business 404 for a published business.
- [ ] It shows the business logo, or initials when there is no logo, and the business name. No fox.
- [ ] Colors and fonts match the business's published palette. Test two businesses with different palettes.
- [ ] A very long business name wraps without breaking the layout.
- [ ] Back to home, Browse services, About, Book now and Contact all open the right pages.
- [ ] The page is marked `noindex`.
- [ ] A wrong business name (`/no-such-business`) still shows the global Fides 404.

### Risks to watch
- Authenticator enrollment gives a false sense of security until sign-in asks for the code and recovery codes exist.
- Hosted TOTP setting must be enabled before release, or setup fails there.
- `MascotLoadingDialog` now looks different inside every workspace (services, staff, availability, account). Confirm that is acceptable on those screens.
- Changing `staffPasswordSchema` use for the new password means a password with no lowercase letter is now rejected.

---

## Checklist

### Code
- [x] Layering follows `docs/ARCHITECTURE.md` (action, service, queries)
- [x] Tenant and role checked on the server through the shared guard
- [x] Inputs validated with zod, public-facing actions rate limited
- [x] No secrets, no personal data in logs, errors or URLs
- [x] No `any`, `@ts-ignore`, non-null `!` or `as unknown as`
- [x] Existing shared components reused (`Button`, `Modal`, `MascotLoadingDialog`, success modal, colour tokens)
- [x] Migration is forward-only and has RLS
- [x] `docs/KNOWN-ISSUES.md` (F16) updated in the same change

### Verification
- [x] `npm run typecheck` passes
- [x] Lint clean for the changed files
- [x] `npm test` passes (196)
- [ ] Manual browser pass, desktop
- [ ] Manual browser pass, 390px (no horizontal scroll, labels visible, focus visible, text 12px or larger)
- [ ] QA cases above completed

### Release
- [ ] Hosted Supabase TOTP enabled (KNOWN-ISSUES H9)
- [ ] Migration `20261208190900` applied to the hosted project through the normal process
- [ ] Decision recorded: authenticator not promoted to merchants until sign-in challenge and recovery codes ship
- [ ] Confirm the branch only contains work meant for this PR (it also holds earlier customer, notification and inquiry commits)
