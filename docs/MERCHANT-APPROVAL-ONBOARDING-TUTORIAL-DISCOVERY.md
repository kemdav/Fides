# Merchant approval, onboarding, and dashboard tutorial

## 1. Approval email and first redirect

- Admin approval runs through `approveApplicationAction` → `approveApplication`. It verifies required documents, then calls the `approve_application` database function. The transaction creates an **active tenant**, owner profile and membership, an unpublished `tenant_settings` row (`is_published = false`), a trial subscription, and sets the application to `approved`.
  Sources: [admin action](../src/app/actions/admin.ts), [application service](../src/lib/applications/service.ts), [approval migration](../supabase/migrations/20261127100100_admin_decisions.sql).
- The approval email’s **“Log in to Fides”** CTA links to the tenant sign-in URL, `/{slug}/login`—not to onboarding and not to a magic-link/auth callback. It tells the owner to sign in with the email and password used to apply, then open the merchant dashboard.
  Sources: [email templates](../src/lib/mail/emails.ts), [tenant login paths](../src/lib/tenant/login-path.ts).
- After successful merchant sign-in, the server action redirects to `/{slug}/dashboard` by default. A validated merchant `redirect` query may take them to another dashboard subroute; the approval email does not supply one. Already-signed-in merchants visiting the login page are also forwarded to their workspace dashboard.
  Sources: [workspace login action](../src/app/actions/workspace-login.ts), [workspace login page](../src/app/(site)/[slug]/login/page.tsx).
- Access is determined by the user’s tenant membership/profile role and tenant access checks—not an approval-email token. Approval status is stored on `account_applications`; successful approval also establishes the active tenant and owner membership used for merchant access. There is **no approval-status or first-login redirect to onboarding** in this flow.

## 2. Onboarding and completion handoff

- The onboarding route is `/{slug}/dashboard/onboarding`. It loads the website setup workspace and renders `SetupWizard`; it is owner-only. If unauthenticated, it sends the user to sign-in with a return URL for onboarding. `?step=branding` selects step 1 on entry; it is a step-navigation parameter, not a completion marker.
  Sources: [onboarding page](../src/app/(site)/[slug]/dashboard/onboarding/page.tsx), [website workspace access](../src/lib/merchant/website-workspace.ts).
- The wizard covers Welcome, Brand Identity, Homepage Content, Business Information, Website Address, Search & Sharing, and Preview & Publish (steps 0–6). Drafts are persisted while progressing; “Finish later” saves the draft and returns to the dashboard without marking setup complete.
  Sources: [setup step data](../src/components/merchant/onboarding/website-setup/setup-data.ts), [setup wizard](../src/components/merchant/onboarding/website-setup/setup-wizard.tsx).
- **Completion means publishing the website.** The publish action writes `is_published = true`, `published_at`, and `setup_completed_at` (same timestamp), clears `setup_dismissed_at` and the draft. After the publish confirmation, the wizard navigates with a full-page `window.location.replace` to `/{activeSlug}/dashboard` (the slug may have changed during setup). The onboarding page also server-redirects to the dashboard when the website is already published.
  Sources: [website setup service](../src/features/website-setup/service.ts), [website setup actions](../src/app/actions/website-setup.ts), [onboarding page](../src/app/(site)/[slug]/dashboard/onboarding/page.tsx), [setup wizard](../src/components/merchant/onboarding/website-setup/setup-wizard.tsx).
- Setup detection uses `tenant_settings.is_published`, `setup_completed_at`, and `setup_dismissed_at`; draft step/metadata is stored in `draft_settings`, with browser draft storage also used as a fallback. The dashboard’s first-website prompt is provided only for an owner when `getWebsitePublished(...)` returns `false`; published, completed, dismissed, or unreadable state does not show it. Dismissing suppresses the prompt but does not publish the site.
  Sources: [website workspace state](../src/lib/merchant/website-workspace.ts), [website setup service](../src/features/website-setup/service.ts), [website setup prompt](../src/components/merchant/onboarding/website-setup/website-setup-prompt.tsx).
- A separate `markWebsiteSetupCompleteAction` writes `setup_completed_at`, but the current wizard does not call it. The onboarding page’s redirect condition is `bootstrap.published`, not that timestamp alone.
  Sources: [website setup actions](../src/app/actions/website-setup.ts), [onboarding page](../src/app/(site)/[slug]/dashboard/onboarding/page.tsx).

## 3. Merchant tutorial behavior

- The dashboard layout wraps active-workspace pages in `MerchantTutorial`; the dashboard sidebar supplies the current role through `useMerchantTutorial`. The tutorial steps are built only after a role is available. Suspended-workspace handling takes a separate layout path.
  Sources: [dashboard layout](../src/app/(site)/[slug]/dashboard/layout.tsx), [merchant sidebar](../src/components/merchant/merchant-sidebar.tsx), [merchant tutorial](../src/features/tutorial/merchant-tutorial.tsx).
- Merchant tutorial progress is stored per workspace under `fides:tutorial:merchant_dashboard:${workspace}` in `localStorage`. The provider defaults to `autoStart = true`; it opens the welcome modal when the key is neither `completed` nor `dismissed`. Dismissing/skipping records `dismissed`; completing and closing the completion dialog records `completed`. Replay clears that key. **Onboarding completion is not consulted** for tutorial auto-start.
  Source: [tutorial provider](../src/features/tutorial/tutorial-provider.tsx).
- Role filtering is in `merchant-steps.ts`: `canManageBookings` includes owner, admin, and receptionist; “manages team” includes only owner and admin. Owner/admin get staff, reports, website settings, and other manager steps; only owner gets booking and subscription settings. Receptionists get booking-management steps but not manager-only pages; staff get the basic overview and appointments steps.
  Sources: [merchant tutorial steps](../src/features/tutorial/merchant-steps.ts), [workspace roles](../src/lib/merchant/workspace-roles.ts).
- On tutorial completion, closing the completion dialog routes to `/{slug}/dashboard` if the merchant is on another tour page; if already there, it stays.
  Source: [tutorial provider](../src/features/tutorial/tutorial-provider.tsx).

## 4. Active targets and account replay

The tour currently references these targets:

| Section | Target(s) | Role availability |
|---|---|---|
| Overview | `overview-metrics`, `overview-schedule` | All merchant roles |
| Overview | `overview-quick-actions` | Owner, admin, receptionist |
| Appointments | `appointments-kpis`, `appointments-list` | All merchant roles |
| Walk-Ins | `add-walk-in`, `waiting-list` | Owner, admin, receptionist |
| Services | `service-create-actions`, `services-catalog` | Owner, admin, receptionist |
| Staff & Availability | `staff-roster` | Owner, admin |
| Staff & Availability | `availability-controls` | Owner, admin, receptionist |
| Payments / Payments & Reports | `payments-ledger` | Owner, admin, receptionist |
| Payments & Reports | `business-reports` | Owner, admin |
| Configuration | `website-controls` | Owner, admin |
| Configuration | `booking-rules`, `subscription-plan` | Owner only |

The first three targets are on the overview dashboard itself; the others are targets on the corresponding dashboard subroutes. The tour’s descriptions and route mapping are in [merchant tutorial steps](../src/features/tutorial/merchant-steps.ts); target markup is in [overview view](../src/components/merchant/overview/overview-view.tsx) and the related merchant feature views.

On `/{slug}/dashboard/account`, the “Guided Tour” card is the last content block, after `AccountPanels`, in the page’s flex-column layout. It contains `TutorialReplayButton`; the button uses the surrounding tutorial provider to clear progress and reopen the welcome dialog.
Sources: [merchant account page](../src/app/(site)/[slug]/dashboard/account/page.tsx), [tutorial replay button](../src/features/tutorial/tutorial-replay-button.tsx).
