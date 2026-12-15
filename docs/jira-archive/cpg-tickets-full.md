# Fides (`CPG`) — Full Jira Ticket Archive

Recovered from local Antigravity/TWG caches and GitHub PR history after Atlassian site restriction (`peteros.atlassian.net`).
Final board status snapshot: **2026-12-12 01:36 +08:00** · Total tickets recovered: **239**

---

## CPG-7 — Project Definition

- **Type:** Epic · **Status:** Done *(previously: In Progress (Design))* · **Priority:** Medium
- **Assignee:** Kem Philip S. David · **Reporter:** Kem Philip S. David
- **Dates:** Due 2026-09-16 · Created 2026-09-24 · Updated 2026-09-24
- **Original URL:** https://peteros.atlassian.net/browse/CPG-7

---

## CPG-9 — Project Identification

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Original URL:** https://peteros.atlassian.net/browse/CPG-9

---

## CPG-10 — Project Identification

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-7 (Project Definition)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-10

---

## CPG-11 — Define Project Scope

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-7 (Project Definition)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-11

---

## CPG-12 — Requirements Gathering

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-7 (Project Definition)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-12

---

## CPG-13 — Project Proposal Presentation

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-7 (Project Definition)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-13

---

## CPG-14 — Documentation Phase

- **Type:** Epic · **Status:** Done *(previously: In Progress (Design))* · **Priority:** Medium
- **Assignee:** Kem Philip S. David · **Reporter:** Kem Philip S. David
- **Dates:** Due 2026-09-26 · Created 2026-09-24 · Updated 2026-09-24
- **Original URL:** https://peteros.atlassian.net/browse/CPG-14

---

## CPG-15 — Project Proposal Document

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-14 (Documentation Phase)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-15

---

## CPG-16 — Software Design Document

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-14 (Documentation Phase)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-16

---

## CPG-17 — Software Requirements Specification

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-14 (Documentation Phase)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-17

---

## CPG-18 — Design Phase

- **Type:** Epic · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Assignee:** Kem Philip S. David · **Reporter:** Kem Philip S. David
- **Dates:** Due 2026-09-26 · Created 2026-09-24 · Updated 2026-10-16
- **Original URL:** https://peteros.atlassian.net/browse/CPG-18

---

## CPG-20 — Setting Environment

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-18 (Design Phase)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-20

---

## CPG-21 — Set-up Figma

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-20 (Setting Environment)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-21

---

## CPG-22 — Setting Environment

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-67 (Development Phase)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-22

---

## CPG-23 — Set-up Github

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-22 (Setting Environment)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-23

---

## CPG-24 — UI/UX Design

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-18 (Design Phase)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-24

---

## CPG-25 — Atomic Design System

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-24 (UI/UX Design)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-25

---

## CPG-32 — Set-up Supabase

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-22 (Setting Environment)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-32

---

## CPG-60 — Authentication

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-67 (Development Phase)
- **Linked GitHub PRs:** [#6 (MERGED)](https://github.com/kemdav/Fides/pull/6)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-60

- Temporary pages for create account, log in account, request account.
- Auths for the clients (So like for services like Dental Clinics, etc)
- Auths for the users for that clients (So users under the Dental Clinic, etc)
- Auths for the Fides Admin (account for us so we could access the tenants overview etc)

---

## CPG-61 — Request Account

- **Type:** Subtask · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-60 (Authentication)
- **Linked GitHub PRs:** [#3 (MERGED)](https://github.com/kemdav/Fides/pull/3)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-61

---

## CPG-62 — Reset Account Request

- **Type:** Subtask · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-60 (Authentication)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-62

---

## CPG-63 — Log In / Log Out

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-60 (Authentication)
- **Linked GitHub PRs:** [#2 (MERGED)](https://github.com/kemdav/Fides/pull/2)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-63

---

## CPG-64 — Authentication Error Handling

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-60 (Authentication)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-64

- **Credential & Form Errors**
  - **Invalid Credentials:** Map Supabase invalid_grant / invalid_credentials to a generic, secure message: *"Invalid email or password."*
  - **Duplicate Registration:** Handle existing email signups gracefully with: *"An account with this email already exists. Log in instead."*
  - **Unverified Email:** Notify unconfirmed users: *"Please check your inbox to verify your email address before signing in."*
  - **Password Strength & Input Validation:** Client-side Zod validation catching short passwords (<8 characters) or invalid email formats before submission.
- **Multi-Tenant & Role Access Errors**
  - **Tenant Mismatch:** Intercept authenticated users attempting to access a tenant dashboard where they hold no membership record ->
    Display: *"You do not have access to this business dashboard."*
  - **Suspended Business Notice:** Intercept logins belonging to a suspended tenant ->
    Display: *"This business account is temporarily suspended. Please contact platform support."*
  - **Unauthorized Role Route Guard:** Redirect unauthorized roles (e.g., staff or customers trying to access /admin) back to their authorized home with an *"Access Denied"* toast.
- **Session, Token & Rate-Limit Errors**
  - **Expired Reset Link:** Catch expired or malformed password reset tokens from callback URLs and prompt the user to request a fresh link.
  - **Expired Sessions:** Automatically clear stale auth tokens and redirect expired sessions to /login?redirect=[current_path] without breaking the UI.
  - **Rate Limiting:** Intercept HTTP 429 errors from Supabase Auth and display: *"Too many login attempts. Please wait a few minutes before trying again."*

---

## CPG-67 — Development Phase

- **Type:** Epic · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Assignee:** Kem Philip S. David · **Reporter:** Kem Philip S. David
- **Dates:** Due 2026-11-14 · Created 2026-09-25 · Updated 2026-11-30
- **Linked GitHub PRs:** [#5 (MERGED)](https://github.com/kemdav/Fides/pull/5), [#8 (MERGED)](https://github.com/kemdav/Fides/pull/8), [#59 (MERGED)](https://github.com/kemdav/Fides/pull/59)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-67

---

## CPG-71 — Software Project Management Plan

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-14 (Documentation Phase)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-71

---

## CPG-72 — Refinement Phase

- **Type:** Epic · **Status:** In Progress (Design) *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Assignee:** Kem Philip S. David · **Reporter:** Kem Philip S. David
- **Dates:** Due 2026-11-17 · Created 2026-10-03 · Updated 2026-11-30
- **Original URL:** https://peteros.atlassian.net/browse/CPG-72

---

## CPG-73 — Deployment

- **Type:** Epic · **Status:** In Progress (Design) *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Assignee:** Kem Philip S. David · **Reporter:** Kem Philip S. David
- **Dates:** Due 2026-11-27 · Created 2026-10-03 · Updated 2026-11-30
- **Original URL:** https://peteros.atlassian.net/browse/CPG-73

---

## CPG-74 — Global Platform Landing Page

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-67 (Development Phase)
- **Linked GitHub PRs:** [#9 (MERGED)](https://github.com/kemdav/Fides/pull/9)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-74

---

## CPG-75 — Approved Design

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-74 (Global Platform Landing Page)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-75

---

## CPG-76 — Frontend

- **Type:** Subtask · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-74 (Global Platform Landing Page)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-76

Component hierarchy — 
`PlatformLayout`
 (header/nav/footer) + 
`Hero`
, 
`FeatureGrid`
, 
`HowItWorks`
, 
`PricingPreview`
, 
`TenantDirectorySearch`
 (public directory of 
`active`
 tenants), 
`RegisterCTA`
. Root 
`src/app/page.tsx`
 is host-aware: renders platform landing when 
`x-fides-tenant`
 is absent, otherwise the tenant landing.
Client state & hooks — 
`useTenantDirectorySearch()`
 with a debounced query; 
`PricingPreview`
 reads 
`subscription_tiers`
; CTA links to 
`/auth/register`
.
Loading/error — skeleton cards for the directory; empty state when no tenants; toast on failed tier fetch; SEO via 
`generateMetadata()`
.

---

## CPG-77 — Backend

- **Type:** Subtask · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-74 (Global Platform Landing Page)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-77

Link the pricing and tier to actual configuration of the pricing and tier stored in the database.

---

## CPG-79 — [PROV-WEB] Landing Page

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Assignee:** Unassigned · **Reporter:** Kem Philip S. David
- **Parent:** CPG-67 (Development Phase)
- **Dates:** Due — · Created 2026-10-14 · Updated 2026-11-27
- **Original URL:** https://peteros.atlassian.net/browse/CPG-79

---

## CPG-80 — [PROV-WEB] Home Page

- **Type:** Task · **Status:** Done *(previously: In Progress (Development))* · **Priority:** Medium
- **Parent:** CPG-67 (Development Phase)
- **Linked GitHub PRs:** [#15 (MERGED)](https://github.com/kemdav/Fides/pull/15), [#51 (MERGED)](https://github.com/kemdav/Fides/pull/51), [#76 (CLOSED)](https://github.com/kemdav/Fides/pull/76), [#82 (MERGED)](https://github.com/kemdav/Fides/pull/82)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-80

---

## CPG-81 — [PROV-WEB] Services Page

- **Type:** Task · **Status:** Done *(previously: To Do (Pages Development))* · **Priority:** Medium
- **Parent:** CPG-67 (Development Phase)
- **Dates:** Due 2026-11-15 · Created — · Updated —
- **Original URL:** https://peteros.atlassian.net/browse/CPG-81

---

## CPG-82 — [PROV-WEB] About and Contact Page

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-67 (Development Phase)
- **Linked GitHub PRs:** [#12 (MERGED)](https://github.com/kemdav/Fides/pull/12)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-82

---

## CPG-83 — [PROV-WEB] My Profile Page

- **Type:** Task · **Status:** Done *(previously: Wireframe Changes)* · **Priority:** Medium
- **Assignee:** Unassigned · **Reporter:** Kem Philip S. David
- **Parent:** CPG-67 (Development Phase)
- **Dates:** Due 2026-11-15 · Created 2026-10-15 · Updated 2026-11-27
- **Original URL:** https://peteros.atlassian.net/browse/CPG-83

---

## CPG-84 — [PROV-WEB] Book an Appointment Page

- **Type:** Task · **Status:** Done *(previously: To Do (Pages Development))* · **Priority:** Medium
- **Parent:** CPG-67 (Development Phase)
- **Dates:** Due 2026-11-18 · Created — · Updated —
- **Linked GitHub PRs:** [#59 (MERGED)](https://github.com/kemdav/Fides/pull/59), [#71 (MERGED)](https://github.com/kemdav/Fides/pull/71)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-84

---

## CPG-85 — [PROV-WEB] Review and Confirmation Screen with one-time QR code

- **Type:** Task · **Status:** Done *(previously: To Do (Pages Development))* · **Priority:** Medium
- **Parent:** CPG-67 (Development Phase)
- **Dates:** Due 2026-11-18 · Created — · Updated —
- **Linked GitHub PRs:** [#59 (MERGED)](https://github.com/kemdav/Fides/pull/59), [#77 (MERGED)](https://github.com/kemdav/Fides/pull/77)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-85

---

## CPG-86 — [PROV-WEB] My Appointments Page

- **Type:** Task · **Status:** Done *(previously: To Do (Pages Development))* · **Priority:** Medium
- **Parent:** CPG-67 (Development Phase)
- **Dates:** Due 2026-11-18 · Created — · Updated —
- **Linked GitHub PRs:** [#58 (MERGED)](https://github.com/kemdav/Fides/pull/58)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-86

---

## CPG-87 — [PROV-WEB] Notifications Page

- **Type:** Task · **Status:** Done *(previously: In Review)* · **Priority:** Medium
- **Parent:** CPG-67 (Development Phase)
- **Dates:** Due 2026-11-18 · Created — · Updated —
- **Linked GitHub PRs:** [#67 (MERGED)](https://github.com/kemdav/Fides/pull/67)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-87

---

## CPG-88 — [PROV-WEB] AI Concierge Chat Drawer and Booking Confirmation Modal

- **Type:** Task · **Status:** Done *(previously: In Progress (Development))* · **Priority:** Medium
- **Parent:** CPG-67 (Development Phase)
- **Dates:** Due 2026-11-19 · Created — · Updated —
- **Linked GitHub PRs:** [#89 (MERGED)](https://github.com/kemdav/Fides/pull/89)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-88

---

## CPG-89 — [ADM-POR] Verification Review Screen

- **Type:** Task · **Status:** Done *(previously: In Review)* · **Priority:** Medium
- **Assignee:** Trixie Dolera · **Reporter:** Kem Philip S. David
- **Parent:** CPG-67 (Development Phase)
- **Dates:** Due — · Created 2026-10-15 · Updated 2026-11-29
- **Original URL:** https://peteros.atlassian.net/browse/CPG-89

---

## CPG-90 — [ADM-POR] Tenant and Subscription Overview

- **Type:** Task · **Status:** Done *(previously: To Do (Development))* · **Priority:** Medium
- **Assignee:** Trixie Dolera · **Reporter:** Kem Philip S. David
- **Parent:** CPG-67 (Development Phase)
- **Dates:** Due 2026-10-15 · Created 2026-10-15 · Updated 2026-11-29
- **Original URL:** https://peteros.atlassian.net/browse/CPG-90

---

## CPG-91 — [ADM-POR] Portal Subscription Tier Management

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-67 (Development Phase)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-91

---

## CPG-92 — [MAN-DAS] Overview

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-67 (Development Phase)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-92

The primary landing and operational control center for the merchant. Displays real-time daily operational KPIs and an interactive daily appointment schedule to replace paper-based tracking.  
**Core Capabilities:**

- **Daily KPI Cards:** Real-time counters for Today's Appointments, Pending Approval Requests, Checked-In Customers, and Completed Revenue.
- **Daily Schedule / Timeline:** Visual calendar list of today's appointments showing time, client name, service, assigned staff, and live status badges.
- **Quick Action Controls:** One-click shortcuts to "+ Add Walk-In", "+ New Booking", and trigger manual appointment status transitions (Checked In, Completed, Cancelled).

---

## CPG-93 — [MAN-DAS] Website Settings

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-67 (Development Phase)
- **Linked GitHub PRs:** [#11 (MERGED)](https://github.com/kemdav/Fides/pull/11), [#27 (MERGED)](https://github.com/kemdav/Fides/pull/27)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-93

---

## CPG-94 — [MAN-DAS] Booking Settings

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-67 (Development Phase)
- **Linked GitHub PRs:** [#24 (MERGED)](https://github.com/kemdav/Fides/pull/24)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-94

Configuration panel allowing the business owner to define the operational rules and behavioral constraints that govern how appointments are scheduled.  
**Core Capabilities:**

- **Approval Mode Toggle:** Switch between *Automatic Confirmation* (instant booking) and *Manual Approval Required* (receptionist/owner must accept before confirming).
- **Buffer Times:** Set required cleanup/preparation buffer minutes between appointments (e.g., 10 mins).
- **Booking Windows:** Define advance booking limits (e.g., must book at least 2 hours in advance, maximum 30 days ahead).
- **Staff Assignment Mode:** Toggle whether staff assignment is automated by the system or left to customer preference ("Any Available" vs. specific staff).
- **Cancellation Policies:** Configure cancellation deadlines and rules.

---

## CPG-95 — [MAN-DAS] Subscription Settings

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-67 (Development Phase)
- **Linked GitHub PRs:** [#33 (MERGED)](https://github.com/kemdav/Fides/pull/33)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-95

Self-service subscription and billing management portal for the tenant business owner.  
**Core Capabilities:**

- **Plan Details:** View current subscription tier (e.g., Basic, Pro, Multi-Branch), billing cycle (Monthly/Annual), and active platform features.
- **Billing Status & History:** View upcoming billing due dates and past automated subscription payment records.
- **Plan Upgrades / Downgrades:** Interface to request tier changes or add-on branches.
- **Automated Due-Date Alerts:** Displays notice of automated email reminders sent prior to subscription renewals.

---

## CPG-96 — [MAN-DAS] Service Management

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-67 (Development Phase)
- **Linked GitHub PRs:** [#29 (MERGED)](https://github.com/kemdav/Fides/pull/29)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-96

Complete CRUD management module for the merchant's service catalog, pricing, packages, and staff eligibility.  
**Core Capabilities:**

- **Service Catalog CRUD:** Add, edit, archive, and delete services (Title, Description, Duration in minutes, Base Price in PHP).
- **Add-ons & Packages:** Group services into bundles/packages and configure optional add-ons with extra cost and duration.
- **Staff Eligibility:** Assign which staff members are certified/eligible to perform each specific service.
- **Active / Inactive Toggle:** Instantly publish or hide services from the public customer booking menu.

---

## CPG-97 — [MAN-DAS] Staff and Permissions

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Assignee:** Shan Michael Raboy · **Reporter:** Kem Philip S. David
- **Parent:** CPG-67 (Development Phase)
- **Dates:** Due 2026-11-16 · Created 2026-10-15 · Updated 2026-11-24
- **Linked GitHub PRs:** [#28 (MERGED)](https://github.com/kemdav/Fides/pull/28)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-97

Employee administration and Role-Based Access Control (RBAC) portal. Allows owners to invite staff, assign dashboard roles, and configure compensation commission models.  
**Core Capabilities:**

- **Staff Roster CRUD:** Invite employees, maintain profiles (Name, Contact, Specialty), and activate/deactivate accounts.
- **Dashboard Role Assignment:** Assign user roles (Owner, Receptionist, Service Staff) with enforced access permissions.
- **Commission Rules Configuration:** Set staff commission rates according to shop policy, configured as either a **Fixed PHP Amount** per service or a **Percentage (%) of Service Price**.
- **Individual Schedule Access:** Limits service staff dashboard accounts to viewing only their own assigned shifts and appointments.

---

## CPG-98 — [MAN-DAS] Availability and Resources

- **Type:** Task · **Status:** Done *(previously: To Do (Development))* · **Priority:** Medium
- **Assignee:** Unassigned · **Reporter:** Kem Philip S. David
- **Parent:** CPG-67 (Development Phase)
- **Dates:** Due 2026-11-15 · Created 2026-10-15 · Updated 2026-11-28
- **Linked GitHub PRs:** [#40 (MERGED)](https://github.com/kemdav/Fides/pull/40)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-98

Allows the business owner to configure staff shifts, working hours, breaks, leaves, and business holiday closures. Also manages physical, shared shop resources such as styling chairs, private rooms, and specialized equipment.  
**Core Capabilities:**

- Set weekly working hours and recurring shifts per staff member.
- Mark business closures, lunch breaks, and approved employee leaves.
- Create and manage physical resource pools (e.g., Room 1, Chair A) that can be linked to services to prevent over-allocation.

---

## CPG-99 — [MAN-DAS] Customer Management

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-67 (Development Phase)
- **Linked GitHub PRs:** [#25 (MERGED)](https://github.com/kemdav/Fides/pull/25)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-99

A centralized customer registry for the merchant. Allows staff to look up existing customer profiles, view visit history, and manage records for both online registered accounts and offline walk-in clients.  
**Core Capabilities:**

- Customer profile lookup by name, phone number, or email.
- View past appointment history, services taken, and total spend per customer.
- **Conditional Registration:** Allows receptionist to trigger an account invite email link to a walk-in customer so they can set a password later without blocking their current in-person visit.

---

## CPG-100 — [MAN-DAS] Add Walk-in Form and Waiting List

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-67 (Development Phase)
- **Linked GitHub PRs:** [#19 (CLOSED)](https://github.com/kemdav/Fides/pull/19), [#23 (MERGED)](https://github.com/kemdav/Fides/pull/23)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-100

Enables the front-desk receptionist to handle immediate in-person service requests. If a slot is immediately free, it creates a walk-in appointment; if all staff/chairs are occupied, it places the client onto an active waiting list.  
**Core Capabilities:**

- **Quick Walk-In Entry:** Form to select requested service, customer name, and assign an available staff member on the spot.
- **Queue / Waiting List:** Place a customer on a standby queue if resources are full.
- **Queue Conversion:** One-click conversion from waiting list into a confirmed appointment once staff or equipment becomes available, without displacing existing scheduled online bookings.

---

## CPG-101 — [MAN-DAS] QR Check-in Scanner

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Assignee:** Shan Michael Raboy · **Reporter:** Kem Philip S. David
- **Parent:** CPG-67 (Development Phase)
- **Dates:** Due — · Created 2026-10-15 · Updated 2026-11-28
- **Linked GitHub PRs:** [#42 (MERGED)](https://github.com/kemdav/Fides/pull/42), [#57 (MERGED)](https://github.com/kemdav/Fides/pull/57)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-101

Provides front-desk staff with a camera-enabled scanner inside the dashboard to validate a client's one-time appointment QR code upon arrival.  
**Core Capabilities:**

- Uses device webcam / mobile camera to scan the customer's one-time QR pass.
- Validates the cryptographic appointment hash against the database.
- Instantly retrieves appointment details and updates status from Confirmed → Checked In.
- Includes a manual fallback search (by customer phone number or short booking code) if the customer's screen is broken or camera fails.

---

## CPG-102 — [MAN-DAS] Payments

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-67 (Development Phase)
- **Linked GitHub PRs:** [#34 (MERGED)](https://github.com/kemdav/Fides/pull/34)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-102

Operational payment recording and financial oversight module. Allows receptionists to record transaction settlements (cash, manual GCash/card) upon service completion, and gives owners visibility over revenue and outstanding balances.  
**Core Capabilities:**

- Record payment method (Cash, E-wallet, Card) and amount received upon appointment completion.
- Update payment status (Unpaid → Paid or Partial).
- Link transactions to customer visit history and feed data into the owner's daily revenue totals and BIR-formatted quarterly sales books.

---

## CPG-103 — [MAN-DAS] Reports, including the BIR Report View

- **Type:** Task · **Status:** Done *(previously: To Do (Development))* · **Priority:** Medium
- **Assignee:** Unassigned · **Reporter:** Kem Philip S. David
- **Parent:** CPG-67 (Development Phase)
- **Dates:** Due 2026-11-19 · Created 2026-10-15 · Updated 2026-11-29
- **Linked GitHub PRs:** [#41 (MERGED)](https://github.com/kemdav/Fides/pull/41), [#66 (MERGED)](https://github.com/kemdav/Fides/pull/66)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-103

Provides the business owner with operational business intelligence and Philippine tax-preparation reporting. The module aggregates appointment outcomes, revenue streams, and booking sources, while providing a standardized, downloadable **BIR-formatted columnar sales ledger** to replace manual paper notebooks.

#### Core Capabilities:

- **Appointment Volume & Outcomes:** Filterable charts/tables tracking Completed, Cancelled, and No-Show rates over custom date ranges.
- **Booking Source Attribution:** Visual breakdown of revenue and volume originating from **Online Web/PWA**, **In-Person Walk-In**, and **Phone/Message Entry**.
- **Staff Performance & Commission Summary:** Tally of services rendered and earned commissions per employee based on configured fixed or percentage rates.

- **Standardized Columnar Book Format:** Tabular view modeled after standard Philippine BIR manual books of accounts (Sales Journal / Cash Receipts Book):
  - Date & Time of Transaction
  - Customer Name (or "Walk-in Client")
  - Unique Transaction / Receipt Reference Code
  - Rendered Service & Quantity
  - Payment Method (Cash, GCash/E-wallet, Card)
  - Gross Sales Amount (PHP)
  - Tax breakdown (VAT / Non-VAT classification toggle)
- **Quarterly Consolidation:** Group sales records into 1st, 2nd, 3rd, and 4th Quarter financial summaries for easier quarterly tax filing preparation.
- **Export Options:** One-click export to **CSV (Excel)** and printable **PDF / Columnar Sheet**.

- Display a persistent, legally required disclaimer banner at the top of the report:
  *"Notice: Fides is an operational management and record consolidation tool. Generated books and quarterly tax summaries are provided for internal reference and filing preparation only. Fides does not transmit electronic returns directly to the Bureau of Internal Revenue."*

---

## CPG-104 — Approved Design

- **Type:** Subtask · **Status:** Done *(previously: In Progress (Design))* · **Priority:** Medium
- **Parent:** CPG-79 ([PROV-WEB] Landing Page)
- **Dates:** Due 2026-10-01 · Created — · Updated —
- **Original URL:** https://peteros.atlassian.net/browse/CPG-104

---

## CPG-105 — Frontend

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Parent:** CPG-79 ([PROV-WEB] Landing Page)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-105

Implement the approved designs in Next.js 16 (App Router) + React 19 + Tailwind v4, wired to the backend actions. Keep the existing CPG-61/62 routes and API contracts so the QA scripts in `DEMO.md` continue to work.

---

## CPG-106 — Backend

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Parent:** CPG-79 ([PROV-WEB] Landing Page)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-106

---

## CPG-107 — Frontend

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-80 ([PROV-WEB] Home Page)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-107

---

## CPG-108 — Backend

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-80 ([PROV-WEB] Home Page)
- **Linked GitHub PRs:** [#22 (MERGED)](https://github.com/kemdav/Fides/pull/22)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-108

---

## CPG-109 — Approved Design

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-80 ([PROV-WEB] Home Page)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-109

---

## CPG-110 — Frontend

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Parent:** CPG-81 ([PROV-WEB] Services Page)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-110

---

## CPG-111 — Backend

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Assignee:** 12 STEM D- Duran, Excel · **Reporter:** Kem Philip S. David
- **Parent:** CPG-81 ([PROV-WEB] Services Page)
- **Dates:** Due — · Created 2026-10-15 · Updated 2026-11-28
- **Original URL:** https://peteros.atlassian.net/browse/CPG-111

**Data / queries**

- **BE-1:** Extend `src/lib/storefront/queries.ts` with `getBookPageData(slug, serviceId?)` returning `{ tenant, services, staff, selectedService }`, reusing `getStorefrontTenant`, `getStorefrontServices`, and `getStorefrontStaff`.
- **BE-2:** New availability query / server action `getAvailableSlots({ tenantId, serviceId, staffId, date })` and `previewAppointmentConflict(input)`; Zod `SlotQuerySchema`, `BookingDraftSchema` in `src/lib/validations/`.
- **BE-3:** Availability Engine (per §2.4): union staff working shifts (`shifts`, `business_hours`) minus `breaks` / `leaves` / `business_closures`; filter staff by `staff_service_skills`; compute windows from `services.duration_minutes` **+ buffer**; exclude overlapping `appointments`; "Any Available" auto-assigns the first eligible staffer. Must return a 30-day view within the SRS 3.4 latency ceiling.
- **BE-4:** Fix the card mapping so the deep link is real — update `toStorefrontServiceCard` (`src/lib/storefront/mappers.ts:21`), `toServiceCardData` (`src/lib/supabase/queries.ts:166`), and the demo `ALL_SERVICES` (`src/components/storefront/storefront-data.ts`) to emit `/${slug}/book?service=<serviceId>` (give demo entries stable ids or route them to `/${slug}/book` without a selection).

**Acceptance criteria**

 
`getAvailableSlots`
 returns correct slots for a service/staff/date and excludes conflicts, breaks, leaves, and closures.
 "Any Available" resolves to a concrete eligible staffer.
 Every service card on Home and Services links to a working 
`/[slug]/book`
 destination.
 Cross-tenant negative test: a service id from another tenant is rejected, not leaked.
 
`npm run lint`
 + 
`npm run typecheck`
 pass; types regenerated if any migration is added.

---

## CPG-112 — Approved Design

- **Type:** Subtask · **Status:** Done *(previously: Wireframe Changes)* · **Priority:** Medium
- **Parent:** CPG-81 ([PROV-WEB] Services Page)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-112

---

## CPG-113 — Frontend

- **Type:** Subtask · **Status:** Done *(previously: In Review)* · **Priority:** Medium
- **Assignee:** Kem Philip S. David · **Reporter:** Kem Philip S. David
- **Parent:** CPG-82 ([PROV-WEB] About and Contact Page)
- **Dates:** Due — · Created 2026-10-15 · Updated 2026-11-14
- **Original URL:** https://peteros.atlassian.net/browse/CPG-113

---

## CPG-114 — Backend

- **Type:** Subtask · **Status:** Done *(previously: In Review)* · **Priority:** Medium
- **Assignee:** Kem Philip S. David · **Reporter:** Kem Philip S. David
- **Parent:** CPG-82 ([PROV-WEB] About and Contact Page)
- **Dates:** Due — · Created 2026-10-15 · Updated 2026-11-14
- **Original URL:** https://peteros.atlassian.net/browse/CPG-114

---

## CPG-115 — Approved Design

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-82 ([PROV-WEB] About and Contact Page)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-115

---

## CPG-116 — Frontend

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Parent:** CPG-83 ([PROV-WEB] My Profile Page)
- **Linked GitHub PRs:** [#73 (MERGED)](https://github.com/kemdav/Fides/pull/73)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-116

---

## CPG-117 — Backend

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Parent:** CPG-83 ([PROV-WEB] My Profile Page)
- **Linked GitHub PRs:** [#83 (MERGED)](https://github.com/kemdav/Fides/pull/83)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-117

---

## CPG-118 — Approved Design

- **Type:** Subtask · **Status:** Done *(previously: In Progress (Design))* · **Priority:** Medium
- **Assignee:** Eupinado, Maica C. · **Reporter:** Kem Philip S. David
- **Parent:** CPG-83 ([PROV-WEB] My Profile Page)
- **Dates:** Due — · Created 2026-10-15 · Updated 2026-11-27
- **Original URL:** https://peteros.atlassian.net/browse/CPG-118

---

## CPG-119 — Frontend

- **Type:** Subtask · **Status:** Done *(previously: In Review)* · **Priority:** Medium
- **Parent:** CPG-84 ([PROV-WEB] Book an Appointment Page)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-119

---

## CPG-120 — Backend

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Parent:** CPG-84 ([PROV-WEB] Book an Appointment Page)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-120

---

## CPG-121 — Approved Design

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Parent:** CPG-84 ([PROV-WEB] Book an Appointment Page)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-121

---

## CPG-122 — Frontend

- **Type:** Subtask · **Status:** Done *(previously: In Review)* · **Priority:** Medium
- **Parent:** CPG-85 ([PROV-WEB] Review and Confirmation Screen with one-time QR code)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-122

---

## CPG-123 — Backend

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Parent:** CPG-85 ([PROV-WEB] Review and Confirmation Screen with one-time QR code)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-123

---

## CPG-124 — Approved Design

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Parent:** CPG-85 ([PROV-WEB] Review and Confirmation Screen with one-time QR code)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-124

---

## CPG-125 — Frontend

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Parent:** CPG-86 ([PROV-WEB] My Appointments Page)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-125

---

## CPG-126 — Backend

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Parent:** CPG-86 ([PROV-WEB] My Appointments Page)
- **Linked GitHub PRs:** [#72 (MERGED)](https://github.com/kemdav/Fides/pull/72)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-126

---

## CPG-127 — Approved Design

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Parent:** CPG-86 ([PROV-WEB] My Appointments Page)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-127

---

## CPG-128 — Frontend

- **Type:** Subtask · **Status:** Done *(previously: Todo (Nice to Have))* · **Priority:** Medium
- **Parent:** CPG-87 ([PROV-WEB] Notifications Page)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-128

---

## CPG-129 — Backend

- **Type:** Subtask · **Status:** Done *(previously: Todo (Nice to Have))* · **Priority:** Medium
- **Parent:** CPG-87 ([PROV-WEB] Notifications Page)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-129

---

## CPG-130 — Approved Design

- **Type:** Subtask · **Status:** Done *(previously: Todo (Nice to Have))* · **Priority:** Medium
- **Parent:** CPG-87 ([PROV-WEB] Notifications Page)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-130

---

## CPG-131 — Frontend

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Parent:** CPG-88 ([PROV-WEB] AI Concierge Chat Drawer and Booking Confirmation Modal)
- **Linked GitHub PRs:** [#62 (MERGED)](https://github.com/kemdav/Fides/pull/62)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-131

---

## CPG-132 — Backend

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Parent:** CPG-88 ([PROV-WEB] AI Concierge Chat Drawer and Booking Confirmation Modal)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-132

---

## CPG-133 — Approved Design

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Parent:** CPG-88 ([PROV-WEB] AI Concierge Chat Drawer and Booking Confirmation Modal)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-133

---

## CPG-134 — Frontend

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-89 ([ADM-POR] Verification Review Screen)
- **Linked GitHub PRs:** [#10 (MERGED)](https://github.com/kemdav/Fides/pull/10), [#35 (MERGED)](https://github.com/kemdav/Fides/pull/35)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-134

---

## CPG-135 — Backend

- **Type:** Subtask · **Status:** Done *(previously: In Review)* · **Priority:** Medium
- **Assignee:** Trixie Dolera · **Reporter:** Kem Philip S. David
- **Parent:** CPG-89 ([ADM-POR] Verification Review Screen)
- **Dates:** Due — · Created 2026-10-15 · Updated 2026-11-29
- **Original URL:** https://peteros.atlassian.net/browse/CPG-135

---

## CPG-136 — Approved Design

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-89 ([ADM-POR] Verification Review Screen)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-136

---

## CPG-137 — Frontend

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-90 ([ADM-POR] Tenant and Subscription Overview)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-137

---

## CPG-138 — Backend

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Parent:** CPG-90 ([ADM-POR] Tenant and Subscription Overview)
- **Linked GitHub PRs:** [#47 (MERGED)](https://github.com/kemdav/Fides/pull/47)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-138

#### **Objective:**

Implement the data models, server actions, and administrative business logic to allow platform administrators to oversee registered tenants, review business verification documents, manage platform access statuses (approval/suspension), and monitor subscription health.

#### **Core Backend Responsibilities:**

1. **Tenant Directory & Metrics Aggregation**
  - Provide endpoints to query the master tenant list with search (by business name or account ID), status filtering (Active, Suspended, Pending), and sorting.
  - Compute real-time dashboard counters:
    - Total active accounts.
    - Subscriptions renewing within 7 days.
    - Currently suspended accounts.
  - Provide a data-export action to generate a CSV export of registered tenants and billing details.
2. **Merchant Verification Workflow**
  - **Document Retrieval:** Generate secure, time-limited signed URLs to inspect private verification files (Business Permits, Owner IDs) stored in Supabase Storage.
  - **Approval Action:** Transition tenant status from pending to active, unlocking the merchant's ability to publish their website and take live bookings.
  - **Document Request / Revision:** Allow admins to flag incomplete items (expired permit, ID mismatch) and trigger an automated email notice to the business owner via SMTP.
  - **Rejection Action:** Transition tenant to rejected with a required recorded rejection rationale.
3. **Tenant Suspension & Access Control**
  - Provide an action to **Suspend** or **Reactivate** a tenant.
  - Enforce immediate platform-level access blocks: when a tenant is suspended, the system blocks public customer bookings on their subdomain and denies merchant dashboard access.
4. **Subscription Plan Overrides & Manual Reminders**
  - Allow administrators to manually update a tenant's assigned subscription tier.
  - Provide a server action to manually trigger a billing renewal reminder email to the business owner.
5. **Administrative Audit Logging**
  - Record every status transition (approvals, rejections, suspensions, and plan modifications) in the immutable admin activity_log, capturing the admin ID, target tenant ID, timestamp, and decision notes.
6. **Authorization & Security**
  - Strictly restrict all administrative endpoints to authenticated users with role === 'admin'. Block all merchant owners, staff, and unauthenticated clients.

---

## CPG-139 — Approved Design

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-90 ([ADM-POR] Tenant and Subscription Overview)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-139

---

## CPG-140 — Frontend

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-91 ([ADM-POR] Portal Subscription Tier Management)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-140

---

## CPG-141 — Backend

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Parent:** CPG-91 ([ADM-POR] Portal Subscription Tier Management)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-141

#### **Objective:**

Implement the data models, server actions, and administrative business logic to allow platform administrators to manage subscription plans, tier entitlements (limits and feature flags), and pricing.

#### **Core Backend Responsibilities:**

1. **Subscription Tier Catalog CRUD**
  - Provide endpoints/actions to create, update, and retrieve platform subscription tiers:
    - **Plan Metadata:** Tier name, description, and monthly price (PHP/USD).
    - **Entitlements & Limits:** Maximum staff accounts, maximum branch locations, and feature inclusion flags (e.g., advanced reporting, multi-location controls).
2. **Tenant Subscription Count Aggregation**
  - Compute and return active metrics for each plan (e.g., number of active subscribed tenants currently assigned to that tier).
3. **Safe Deletion & Archival Logic**
  - Implement **soft deletion / archiving** for deleted plans:
    - Discontinue plans so they are hidden from new merchant onboarding.
    - Ensure existing tenants assigned to the deleted plan remain unaffected and maintain their current limits.
4. **Administrative Audit Logging**
  - Record every tier creation, modification, and deletion in the platform activity_log (capturing admin user ID, timestamp, and previous vs. new values).
5. **Security & Role-Based Access Control**
  - Enforce strict platform-level authorization: all tier management endpoints must require an active session where role === 'admin'. Block all merchant owners, staff, and public users.

---

## CPG-142 — Approved Design

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-91 ([ADM-POR] Portal Subscription Tier Management)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-142

---

## CPG-143 — Frontend

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-92 ([MAN-DAS] Overview)
- **Linked GitHub PRs:** [#16 (MERGED)](https://github.com/kemdav/Fides/pull/16)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-143

---

## CPG-144 — Backend

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-92 ([MAN-DAS] Overview)
- **Linked GitHub PRs:** [#21 (MERGED)](https://github.com/kemdav/Fides/pull/21)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-144

---

## CPG-145 — Approved Design

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-92 ([MAN-DAS] Overview)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-145

---

## CPG-146 — Frontend

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-93 ([MAN-DAS] Website Settings)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-146

---

## CPG-147 — Backend

- **Type:** Subtask · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-93 ([MAN-DAS] Website Settings)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-147

#### **Objective:**

Implement the data models, server actions, and storage handlers to support the merchant's public website configuration (branding, business profile, domain/subdomain settings, and SEO metadata).

#### **Core Backend Responsibilities:**

1. **Website Profile & Branding CRUD**
  - Provide endpoints/actions to fetch and update tenant website preferences:
    - **Branding:** Brand colors, typography, headline, and display toggles.
    - **Business Info:** Business name, category, bio, address, contact details, and operating hours.
    - **SEO & Social:** Meta titles, meta descriptions, search engine visibility toggles, and social share metadata.
2. **Draft vs. Published State Management**
  - Support saving changes as working drafts without immediately reflecting on the live customer-facing website.
  - Provide a publish action that commits draft settings to the live tenant configuration.
3. **Subdomain & Address Management**
  - Validate uniqueness and format of updated tenant slugs (e.g., [subdomain].fides.app).
  - Prevent conflicts with reserved system routes (e.g., admin, api, login).
  - Store and track status for custom domain connection records.
4. **Media Asset Storage**
  - Handle image uploads for business logos, cover banners, and social sharing previews using Supabase Storage.
  - Enforce tenant-isolated storage buckets (ensure one merchant cannot access or overwrite another’s assets).
5. **Security & Access Control**
  - Enforce Role-Based Access Control: strictly restrict website configuration mutations to authenticated users with the Owner role.
  - Enforce Row-Level Security (RLS) so updates only apply to the user's specific tenant_id.

---

## CPG-148 — Approved Design

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-93 ([MAN-DAS] Website Settings)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-148

---

## CPG-149 — Frontend

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-94 ([MAN-DAS] Booking Settings)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-149

---

## CPG-150 — Backend

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-94 ([MAN-DAS] Booking Settings)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-150

---

## CPG-151 — Approved Design

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-94 ([MAN-DAS] Booking Settings)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-151

---

## CPG-152 — Frontend

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-95 ([MAN-DAS] Subscription Settings)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-152

---

## CPG-153 — Backend

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-95 ([MAN-DAS] Subscription Settings)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-153

---

## CPG-154 — Approved Design

- **Type:** Subtask · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-95 ([MAN-DAS] Subscription Settings)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-154

---

## CPG-155 — Frontend

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-96 ([MAN-DAS] Service Management)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-155

---

## CPG-156 — Backend

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-96 ([MAN-DAS] Service Management)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-156

---

## CPG-157 — Approved Design

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-96 ([MAN-DAS] Service Management)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-157

---

## CPG-158 — Frontend

- **Type:** Subtask · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-97 ([MAN-DAS] Staff and Permissions)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-158

---

## CPG-159 — Backend

- **Type:** Subtask · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-97 ([MAN-DAS] Staff and Permissions)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-159

---

## CPG-160 — Approved Design

- **Type:** Subtask · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-97 ([MAN-DAS] Staff and Permissions)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-160

---

## CPG-161 — Frontend

- **Type:** Subtask · **Status:** Done · **Priority:** Medium
- **Assignee:** giochristian04 · **Reporter:** Kem Philip S. David
- **Parent:** CPG-98 ([MAN-DAS] Availability and Resources)
- **Dates:** Due — · Created 2026-10-15 · Updated 2026-11-28
- **Original URL:** https://peteros.atlassian.net/browse/CPG-161

---

## CPG-162 — Backend

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Assignee:** Shan Michael Raboy · **Reporter:** Kem Philip S. David
- **Parent:** CPG-98 ([MAN-DAS] Availability and Resources)
- **Dates:** Due — · Created 2026-10-15 · Updated 2026-11-28
- **Original URL:** https://peteros.atlassian.net/browse/CPG-162

---

## CPG-163 — Approved Design

- **Type:** Subtask · **Status:** Done *(previously: In Review (Design))* · **Priority:** Medium
- **Assignee:** giochristian04 · **Reporter:** Kem Philip S. David
- **Parent:** CPG-98 ([MAN-DAS] Availability and Resources)
- **Dates:** Due — · Created 2026-10-15 · Updated 2026-11-26
- **Original URL:** https://peteros.atlassian.net/browse/CPG-163

---

## CPG-164 — Frontend

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-99 ([MAN-DAS] Customer Management)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-164

---

## CPG-165 — Backend

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-99 ([MAN-DAS] Customer Management)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-165

---

## CPG-166 — Approved Design

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-99 ([MAN-DAS] Customer Management)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-166

---

## CPG-167 — Frontend

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-100 ([MAN-DAS] Add Walk-in Form and Waiting List)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-167

---

## CPG-168 — Backend

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-100 ([MAN-DAS] Add Walk-in Form and Waiting List)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-168

---

## CPG-169 — Approved Design

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-100 ([MAN-DAS] Add Walk-in Form and Waiting List)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-169

---

## CPG-170 — Frontend

- **Type:** Subtask · **Status:** Done · **Priority:** Medium
- **Assignee:** Unassigned · **Reporter:** Kem Philip S. David
- **Parent:** CPG-101 ([MAN-DAS] QR Check-in Scanner)
- **Dates:** Due — · Created 2026-10-15 · Updated 2026-11-28
- **Original URL:** https://peteros.atlassian.net/browse/CPG-170

---

## CPG-171 — Backend

- **Type:** Subtask · **Status:** Done · **Priority:** Medium
- **Assignee:** Unassigned · **Reporter:** Kem Philip S. David
- **Parent:** CPG-101 ([MAN-DAS] QR Check-in Scanner)
- **Dates:** Due — · Created 2026-10-15 · Updated 2026-11-28
- **Original URL:** https://peteros.atlassian.net/browse/CPG-171

---

## CPG-172 — Approved Design

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Parent:** CPG-101 ([MAN-DAS] QR Check-in Scanner)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-172

---

## CPG-173 — Frontend

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-102 ([MAN-DAS] Payments)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-173

---

## CPG-174 — Backend

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-102 ([MAN-DAS] Payments)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-174

---

## CPG-175 — Approved Design

- **Type:** Subtask · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-102 ([MAN-DAS] Payments)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-175

---

## CPG-176 — Frontend

- **Type:** Subtask · **Status:** Done · **Priority:** Medium
- **Assignee:** giochristian04 · **Reporter:** Kem Philip S. David
- **Parent:** CPG-103 ([MAN-DAS] Reports, including the BIR Report View)
- **Dates:** Due — · Created 2026-10-15 · Updated 2026-11-29
- **Original URL:** https://peteros.atlassian.net/browse/CPG-176

---

## CPG-177 — Backend

- **Type:** Subtask · **Status:** Done *(previously: To Do (Pages Development))* · **Priority:** Medium
- **Assignee:** John Emmanuel Pacres · **Reporter:** Kem Philip S. David
- **Parent:** CPG-103 ([MAN-DAS] Reports, including the BIR Report View)
- **Dates:** Due — · Created 2026-10-15 · Updated 2026-11-28
- **Original URL:** https://peteros.atlassian.net/browse/CPG-177

---

## CPG-178 — Approved Design

- **Type:** Subtask · **Status:** Done *(previously: In Review (Design))* · **Priority:** Medium
- **Assignee:** giochristian04 · **Reporter:** Kem Philip S. David
- **Parent:** CPG-103 ([MAN-DAS] Reports, including the BIR Report View)
- **Dates:** Due — · Created 2026-10-15 · Updated 2026-11-26
- **Original URL:** https://peteros.atlassian.net/browse/CPG-178

---

## CPG-179 — Database Schema

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-67 (Development Phase)
- **Linked GitHub PRs:** [#4 (CLOSED)](https://github.com/kemdav/Fides/pull/4)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-179

Every PR Check:

Migration is idempotent (
`if not exists`
, 
`drop ... if exists`
) and re-runnable.
RLS enabled on every new table; policies match D-08.
Grants match policies; anon only where a row/column is explicitly public.
`set_updated_at`
 trigger on every table with 
`updated_at`
 (D-09).
FK indexes and 
`tenant_id`
 indexes per D-10.
Enums created idempotently on first use (D-07).
`supabase db reset`
 applies cleanly on an empty database.
`supabase gen types typescript --local > src/types/database.types.ts`
 run and committed.
`npm run lint`
 and 
`npm run typecheck`
 green.
Two-tenant RLS negative test attached (D-15).
Screenshot/log of the wired UI attached (Definition of Done).

---

## CPG-180 — Tenant Branding & Settings

- **Type:** Subtask · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-179 (Database Schema)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-180

**File:** `supabase/migrations/00002_tenant_branding.sql`

**Objective.** Extend `tenants` with the public branding/contact fields the tenant website needs, and create the one-row-per-tenant settings table used by the public site and auth registration.

**Schema**

- `alter table public.tenants add column if not exists logo_url text, brand_color text, address text, phone text, timezone text;` (§2.1 BE-1). Add `check (brand_color is null or brand_color ~ '^#[0-9A-Fa-f]{6}$')`.
- `create table if not exists public.tenant_settings` — `tenant_id uuid primary key references public.tenants(id) on delete cascade`, `display_name text`, `tagline text`, `about text`, `currency char(3) not null default 'PHP'`, `locale text not null default 'en-PH'`, `created_at timestamptz not null default now()`, `updated_at timestamptz not null default now()`.

**RLS & grants**

- `tenant_settings`: owner/admin write (`current_profile_role() in ('owner','admin')`); authenticated read for the caller's tenant; anon read only when the parent tenant is `active`.
- No change to the baseline `tenants` policies — the new columns inherit `tenants_select_public_active` and `tenants_update_owner_or_admin`.

**Indexes / triggers**

- PK on `tenant_settings.tenant_id`; `set_updated_at` trigger (D-09).

**Realtime:** none.

**Acceptance criteria**

`supabase db reset`
 clean; existing tenants keep working (new columns 
`NULL`
).
Registration flow (module 1.2) can insert the default 
`tenant_settings`
 row.
Negative test: tenant A cannot read/update tenant B's settings.

---

## CPG-181 — Catalog

- **Type:** Subtask · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-179 (Database Schema)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-181

**File:** `supabase/migrations/00003_catalog.sql`

**Objective.** Introduce the service catalog, add-ons, packages, and the pgvector embedding used by the AI concierge.

**Schema**

- `service_categories`: `id uuid pk`, `tenant_id`, `name text`, `slug text`, `sort_order int not null default 0`, `active boolean not null default true`, timestamps; `unique (tenant_id, slug)`.
- `services`: `id`, `tenant_id`, `category_id` (nullable FK → `service_categories`), `name text`, `slug text`, `description text`, `duration_minutes int not null check (duration_minutes > 0)`, `buffer_minutes int not null default 0 check (buffer_minutes >= 0)`, `price_cents int not null default 0 check (price_cents >= 0)`, `active boolean not null default true`, `embedding extensions.vector(768)`, timestamps; `unique (tenant_id, slug)`.
- `service_addons`: `id`, `tenant_id`, `name`, `price_cents int`, `duration_minutes int`, `active boolean`, timestamps.
- `service_addon_links`: `tenant_id`, `service_id`, `addon_id`, `primary key (service_id, addon_id)`.
- `packages`: `id`, `tenant_id`, `name`, `slug`, `description`, `price_cents int`, `active`, timestamps; `unique (tenant_id, slug)`.
- `package_items`: `tenant_id`, `package_id`, `service_id`, `quantity int not null default 1`, `primary key (package_id, service_id)`.

**pgvector (D-11)**

- HNSW index `services_embedding_idx` on `services.embedding vector_cosine_ops`.
- `public.match_services(query_embedding, match_count, p_tenant_id)` — `security invoker`, ordered by `embedding <=> query_embedding`.

**RLS & grants**

- Anon `select` on `active` rows of `service_categories`, `services`, `service_addons`, `packages` for `active` tenants; join tables follow their parents.
- Authenticated owner/admin write; tenant scoping per D-08.

**Indexes / triggers**

- `<table>_tenant_id_idx` on every table; `services (tenant_id, category_id, active)`.
- `set_updated_at` on every table with `updated_at`.

**Realtime:** none.

**Acceptance criteria**

Catalog reads return only 
`active`
 rows to anon; drafts stay hidden.
Soft delete flips 
`services.active = false`
; no hard delete with future appointments.
`match_services`
 returns tenant-scoped top-K and never leaks another tenant.
Embedding column is 
`extensions.vector(768)`
; types include it after regeneration.

---

## CPG-182 — Staff, availability & resources

- **Type:** Subtask · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-179 (Database Schema)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-182

**File:** `supabase/migrations/00004_staff_availability.sql`

**Objective.** Model the staff roster, weekly business hours, shift/leave/closure calendar, and bookable resources that the availability engine reads.

**Enums (D-07)**

- `commission_type` — `fixed`, `percentage`.
- `resource_type` — `room`, `chair`, `equipment`, `vehicle`, `other`.

**Schema**

- `staff_members`: `id`, `tenant_id`, `profile_id` (nullable FK → `profiles`), `full_name`, `title`, `bio`, `image_url`, `commission_type public.commission_type not null default 'fixed'`, `commission_value numeric(12,2) not null default 0`, `active boolean not null default true`, `sort_order int not null default 0`, timestamps; `unique (tenant_id, profile_id)`.
- `staff_service_skills`: `tenant_id`, `staff_id`, `service_id`, `primary key (staff_id, service_id)`.
- `business_hours`: `id`, `tenant_id`, `day_of_week smallint check (day_of_week between 0 and 6)`, `opens_at time`, `closes_at time`, `is_closed boolean not null default false`; `unique (tenant_id, day_of_week)`; `check (is_closed or closes_at > opens_at)`.
- `shifts`: `id`, `tenant_id`, `staff_id`, `starts_at timestamptz`, `ends_at timestamptz`, `check (ends_at > starts_at)`.
- `breaks`: `id`, `tenant_id`, `shift_id`, `starts_at`, `ends_at`, `check (ends_at > starts_at)`.
- `leaves`: `id`, `tenant_id`, `staff_id`, `starts_on date`, `ends_on date`, `reason text`, `approved boolean not null default true`, `check (ends_on >= starts_on)`.
- `business_closures`: `id`, `tenant_id`, `starts_at`, `ends_at`, `reason text`, `check (ends_at > starts_at)`.
- `resources`: `id`, `tenant_id`, `name`, `type public.resource_type not null default 'room'`, `capacity int not null default 1`, `active boolean not null default true`, timestamps.
- `service_resources`: `tenant_id`, `service_id`, `resource_id`, `primary key (service_id, resource_id)`.
- `resource_allocations` (D-02): `id`, `tenant_id`, `resource_id`, `appointment_id uuid` (nullable, **no FK until DB-05**), `starts_at`, `ends_at`, timestamps, `check (ends_at > starts_at)`; `unique (resource_id, starts_at)` to block double-allocation.

**RLS & grants**

- Owner/admin manage staff, hours, shifts, breaks, leaves, closures, resources.
- Anon/authenticated read of staff limited by **column grants** to `id, tenant_id, full_name, title, bio, image_url, sort_order` (so `commission_*` never reaches the public site) plus RLS `active = true` and parent tenant `active`.
- Availability tables are tenant-scoped read for authenticated staff roles.

**Indexes / triggers**

- `(tenant_id, starts_at, ends_at)` on `shifts`, `breaks`, `leaves`, `business_closures`, `resource_allocations`; FK indexes per D-10; `set_updated_at` where applicable.

**Realtime:** none.

**Acceptance criteria**

Availability engine can compute shifts minus breaks/leaves/closures per tenant.
Anon can read only the safe staff columns (no 
`commission_*`
 leakage).
`resource_allocations`
 has no 
`appointments`
 FK yet (added in DB-05).

---

## CPG-183 — Appointments, QR passes & notifications

- **Type:** Subtask · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-179 (Database Schema)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-183

**File:** `supabase/migrations/00005_appointments.sql`

**Objective.** Create the scheduling core: appointments, their service lines, the immutable status audit trail, QR check-in passes, and in-app notifications. Resolve the `resource_allocations` FK.

**Enums (D-07)**

- `appointment_status` — `pending_approval`, `confirmed`, `checked_in`, `in_service`, `completed`, `cancelled`, `rejected`, `expired`, `no_show` (SRS 3.1.5).
- `booking_source` — `online`, `walk_in`, `phone` (SRS 3.1.5).
- `notification_channel` — `in_app`, `email`, `sms`.

**Schema**

- `appointments`: `id`, `tenant_id`, `customer_id uuid` (nullable, **FK added in DB-06**), `staff_id` (FK → `staff_members`), `source public.booking_source not null default 'online'`, `status public.appointment_status not null default 'pending_approval'`, `starts_at timestamptz`, `ends_at timestamptz`, `timezone text`, `notes text`, `total_cents int not null default 0`, `created_by uuid` (FK → `profiles`), `cancelled_at`, `cancellation_reason text`, timestamps; `check (ends_at > starts_at)`.
- `appointment_services`: `tenant_id`, `appointment_id`, `service_id`, `staff_id` (nullable), `price_cents int`, `duration_minutes int`, `primary key (appointment_id, service_id)`.
- `appointment_status_history`: `id`, `tenant_id`, `appointment_id`, `from_status public.appointment_status`, `to_status public.appointment_status`, `changed_by uuid` (FK → `profiles`, nullable for system), `changed_at timestamptz not null default now()`, `note text`.
- `qr_passes`: `id`, `tenant_id`, `appointment_id`, `token uuid not null unique default gen_random_uuid()`, `issued_at`, `expires_at`, `used_at`.
- `notifications` (D-06): `id`, `tenant_id`, `recipient_id uuid not null` (FK → `profiles`), `type text`, `payload jsonb not null default '{}'`, `channel public.notification_channel not null default 'in_app'`, `read_at timestamptz`, `created_at`.

**Constraints**

- `alter table public.resource_allocations add constraint resource_allocations_appointment_id_fkey foreign key (appointment_id) references public.appointments(id) on delete cascade;`

**Audit trigger**

- `log_appointment_status_change()` — `after update of status` inserts into `appointment_status_history` with `auth.uid()` as `changed_by`. Guarantees SRS 3.5.5 audit.

**RLS & grants**

- Operational roles (`owner`, `admin`, `receptionist`, `staff`) read/write appointments in their tenant; anon has no direct table access (booking goes through a server action/RPC).
- `notifications`: recipient-only read/update (`recipient_id = auth.uid()`); owner/admin read all.
- `appointment_status_history` and `qr_passes` follow the parent appointment.

**Indexes / triggers**

- `appointments (tenant_id, starts_at)`, `appointments (staff_id, starts_at)`, `appointment_status_history (appointment_id, changed_at)`; `set_updated_at` on `appointments`.

**Realtime (D-12):** add `appointments` and `notifications` to `supabase_realtime`.

**Acceptance criteria**

`appointment_status_history`
 is written automatically on every status transition (actor + timestamp).
Both 
`appointments`
 and 
`notifications`
 stream over Realtime without a manual refresh.
`resource_allocations.appointment_id`
 FK exists and cascades on appointment delete.
Cross-tenant negative test passes for appointments and notifications.

---

## CPG-184 — Customers, notes & reviews

- **Type:** Subtask · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-179 (Database Schema)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-184

**File:** `supabase/migrations/00006_customers.sql`

**Objective.** Add the customer record (registered and guest), internal notes, and reviews; then resolve the deferred `appointments.customer_id` FK.

**Enums (D-07)**

- `review_status` — `pending`, `published`, `hidden`.

**Schema**

- `customers`: `id`, `tenant_id`, `profile_id uuid` (nullable FK → `profiles`; `null` for guest or unregistered clients), `full_name`, `email`, `phone`, `birthday date`, `marketing_opt_in boolean not null default false`, timestamps; `unique (tenant_id, profile_id)`; index `(tenant_id, email)`, `(tenant_id, phone)`.
- `customer_notes`: `id`, `tenant_id`, `customer_id` (FK → `customers` on delete cascade), `author_id uuid` (FK → `profiles`), `body text not null`, `created_at`.
- `reviews` (D-03): `id`, `tenant_id`, `customer_id` (FK → `customers`), `appointment_id` (nullable FK → `appointments`), `staff_id` (nullable FK → `staff_members`), `rating smallint not null check (rating between 1 and 5)`, `comment text`, `status public.review_status not null default 'pending'`, `published_at`, timestamps; `unique (appointment_id)` so one review per completed appointment.

**Deferred constraint (D-05)**

- `alter table public.appointments add constraint appointments_customer_id_fkey foreign key (customer_id) references public.customers(id) on delete set null;`

**RLS & grants**

- Operational roles manage `customers` and `customer_notes` in their tenant.
- A customer may select their own `customers` row (`profile_id = auth.uid()`) and update contact fields only.
- `reviews`: anon/authenticated read only when `status = 'published'`; inserts limited to the customer's own completed appointment; owner/admin moderate (update `status`, `published_at`).
- No anon access to `customer_notes`.

**Indexes / triggers**

- Indexes above; `reviews (tenant_id, status, published_at)`; `set_updated_at` on `customers` and `reviews`.

**Realtime:** none.

**Acceptance criteria**

- Anon can read published reviews only; `pending`/`hidden` reviews stay private.
- Guest appointments keep `customer_id = null` and still satisfy the FK.
- A customer cannot read another customer's record or notes.
- Types regenerated; lint/typecheck green.

---

## CPG-185 — Walk-ins & waitlist

- **Type:** Subtask · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-179 (Database Schema)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-185

**File:** `supabase/migrations/00007_walkins.sql`

**Objective.** Support the front-desk walk-in queue and optional online waitlist, converting a waitlist entry into a real appointment without re-entering data.

**Enums (D-07)**

- `waitlist_status` — `waiting`, `notified`, `converted`, `expired`, `cancelled`.

**Schema**

- `waitlist_entries`: `id`, `tenant_id`, `customer_id uuid` (nullable FK → `customers` **on delete restrict**), `guest_name text`, `guest_phone text`, `service_id` (nullable FK → `services`), `staff_id` (nullable FK → `staff_members`), `status public.waitlist_status not null default 'waiting'`, `joined_at timestamptz not null default now()`, `notified_at`, `converted_appointment_id uuid` (nullable FK → `appointments`), `notes text`, timestamps; `check (customer_id is not null or guest_name is not null)`.

**RLS & grants**

- Operational roles (`owner`, `admin`, `receptionist`, `staff`) manage entries in their tenant.
- No anon access; the public site never writes the queue directly.
- Conversion updates `status = 'converted'` and sets `converted_appointment_id`.

**Indexes / triggers**

- `waitlist_entries (tenant_id, status, joined_at)`; `set_updated_at`.

**Realtime (D-12):** add `waitlist_entries` to `supabase_realtime`.

**Acceptance criteria**

Waitlist entries transition 
`waiting → notified → converted/expired/cancelled`
 and stream over Realtime.
Converting an entry links the created appointment and never duplicates it.
Deleting a customer referenced by a waitlist entry is rejected with a clear FK error (
`RESTRICT`
), not a check-constraint violation.
Cross-tenant negative test passes for the queue.

---

## CPG-186 — Payments

- **Type:** Subtask · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-179 (Database Schema)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-186

**File:** `supabase/migrations/00008_payments.sql`

**Objective.** Record payments and refunds against appointments so the dashboard can aggregate daily revenue and the reports module can produce BIR exports.

**Enums (D-07)**

- `payment_method` — `cash`, `gcash`, `maya`, `card`, `bank_transfer`, `other`.
- `payment_status` — `pending`, `paid`, `refunded`, `voided`, `failed`.

**Schema**

- `payments`: `id`, `tenant_id`, `appointment_id` (nullable FK → `appointments` on delete set null), `customer_id` (nullable FK → `customers`), `amount_cents int not null check (amount_cents >= 0)`, `currency char(3) not null default 'PHP'`, `method public.payment_method not null default 'cash'`, `status public.payment_status not null default 'pending'`, `reference text`, `paid_at timestamptz`, `created_by uuid` (FK → `profiles`), timestamps.

**RLS & grants**

- Operational roles read/write payments in their tenant; `owner|admin` may void/refund.
- A customer may select payments linked to their own `customers` row; no customer writes.

**Indexes / triggers**

- `payments (tenant_id, paid_at)`, `payments (appointment_id)`; `set_updated_at`.

**Realtime:** none (dashboard reads on request; appointments Realtime already covers the feed).

**Acceptance criteria**

Dashboard revenue aggregation (
`sum(amount_cents) where status = 'paid'`
) returns only the tenant's paid rows for the requested day.
Refund/void transitions preserve the original row (no destructive edits).
Amounts are integer minor units; no floating-point money.

---

## CPG-187 — Booking rules on tenant_settings

- **Type:** Subtask · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-179 (Database Schema)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-187

**File:** `supabase/migrations/00009_settings.sql`

**Objective.** Add the booking-rule columns the availability engine, booking stepper, and AI concierge read. This migration **alters** `tenant_settings`; it never re-creates it (D-04).

**Schema (all **`ADD COLUMN IF NOT EXISTS`**)**

- `booking_lead_time_minutes int not null default 0`
- `cancellation_window_hours int not null default 24`
- `reschedule_window_hours int not null default 24`
- `max_advance_days int not null default 60`
- `slot_interval_minutes int not null default 30`
- `auto_confirm boolean not null default false`
- `require_deposit boolean not null default false`
- `deposit_percent numeric(5,2) not null default 0 check (deposit_percent between 0 and 100)`
- `ai_concierge_enabled boolean not null default true`

**RLS & grants**

- Inherits the `tenant_settings` policies from DB-02 (owner/admin write; anon read for active tenants). No new policy is created.

**Indexes / triggers**

- None beyond the existing PK and `set_updated_at` trigger.

**Realtime:** none.

**Acceptance criteria**

- No duplicate `CREATE TABLE tenant_settings` exists; `db reset` applies both files cleanly.
- Booking engine reads lead time / slot interval / max advance days from these columns.
- Concierge respects `ai_concierge_enabled` before answering.

---

## CPG-188 — Admin, verification & subscriptions

- **Type:** Subtask · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-179 (Database Schema)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-188

**File:** `supabase/migrations/00010_admin.sql`

**Objective.** Add the super-admin compliance and platform subscription schema used by the admin portal, registration plan selection, and the public pricing preview.

**Enums (D-07)**

- `verification_status` — `pending`, `approved`, `rejected`.
- `subscription_status` — `trialing`, `active`, `past_due`, `cancelled`, `expired`.

**Schema**

- `verification_documents`: `id`, `tenant_id` (FK → `tenants` on delete cascade), `doc_type text`, `storage_path text`, `status public.verification_status not null default 'pending'`, `reviewed_by uuid` (FK → `profiles`), `reviewed_at`, `rejection_reason text`, timestamps.
- `subscription_tiers`: `id`, `code text not null unique` (`basic`/`business`/`enterprise`), `name text`, `price_cents int not null default 0`, `billing_interval text not null default 'month' check (billing_interval in ('month','year'))`, `active boolean not null default true`, `sort_order int not null default 0`, `created_at`.
- `tier_features`: `id`, `tier_id` (FK → `subscription_tiers` on delete cascade), `feature_key text`, `enabled boolean not null default true`, `limit_value int`, `unique (tier_id, feature_key)`.
- `subscriptions`: `id`, `tenant_id` (FK → `tenants` on delete cascade), `tier_id` (FK → `subscription_tiers`), `status public.subscription_status not null default 'trialing'`, `trial_ends_at`, `current_period_start`, `current_period_end`, timestamps.

**Constraints**

- Partial unique index: one live subscription per tenant — `create unique index subscriptions_one_active_per_tenant on public.subscriptions (tenant_id) where status in ('trialing','active','past_due');`

**RLS & grants**

- `verification_documents`: platform admin full access; tenant owner read-only on own rows.
- `subscription_tiers` / `tier_features`: anon + authenticated read of `active` tiers (public pricing preview); platform admin write.
- `subscriptions`: platform admin full access; tenant owner read-only on own row. Creation on registration uses the service role.

**Indexes / triggers**

- `verification_documents (tenant_id, status)`; `subscriptions (tenant_id)`; `set_updated_at` on `verification_documents` and `subscriptions`.

**Realtime:** none.

**Acceptance criteria**

Anon can read public tiers/features, but verification documents and subscriptions are never anon-readable.
Registration creates exactly one 
`trialing`
 subscription per tenant (partial unique index).
Platform admin can approve/reject verification; owner sees the status read-only.

---

## CPG-189 — [MAN-DAS] Onboarding

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-67 (Development Phase)
- **Linked GitHub PRs:** [#39 (MERGED)](https://github.com/kemdav/Fides/pull/39)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-189

---

## CPG-190 — Approved Design

- **Type:** Subtask · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-189 ([MAN-DAS] Onboarding)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-190

Deliver the complete Figma design for every onboarding page, in all states, before frontend work starts.

| # | Page | Frames | Required states |
| --- | --- | --- | --- |
| 1 | Request Account | `Onboarding / Request / Step 1-4` (Desktop-1440, Mobile-390) | default, focused, error, submitting, success |
| 2 | Plan Selection | `Onboarding / Request / Step 2` | default, selected, disabled, comparison |
| 3 | Verification Upload | `Onboarding / Request / Step 3` | empty, drag-over, uploading, file-error, uploaded |
| 4 | Application Status | `Onboarding / Status` | pending, in_review, needs_revision, approved, rejected |
| 5 | Reset Account Request | `Onboarding / Reset` | password reset, lookup, revise, resend, not-found |
| 6 | Admin Review Queue | `Admin / Onboarding / Queue` | default, empty, filtered, loading |
| 7 | Admin Application Detail | `Admin / Onboarding / Detail` | pending, approve, reject, needs-revision, document preview |
| 8 | Configuration Checklist | `Onboarding / Configure` | incomplete, in-progress, complete |
| 9 | Website Preview | `Onboarding / Preview` | preview banner, unpublished state |
| 10 | Website Publish | `Onboarding / Publish` | confirm, blocked (verification pending), live |
| 11 | Transactional Emails | `Onboarding / Emails` | received, needs-revision, approved, rejected, published |

| # | Page | Frames | Required states |
| --- | --- | --- | --- |
| 1 | Request Account | `Onboarding / Request / Step 1-4` (Desktop-1440, Mobile-390) | default, focused, error, submitting, success |
| 2 | Plan Selection | `Onboarding / Request / Step 2` | default, selected, disabled, comparison |
| 3 | Verification Upload | `Onboarding / Request / Step 3` | empty, drag-over, uploading, file-error, uploaded |
| 4 | Application Status | `Onboarding / Status` | pending, in_review, needs_revision, approved, rejected |
| 5 | Reset Account Request | `Onboarding / Reset` | password reset, lookup, revise, resend, not-found |
| 6 | Admin Review Queue | `Admin / Onboarding / Queue` | default, empty, filtered, loading |
| 7 | Admin Application Detail | `Admin / Onboarding / Detail` | pending, approve, reject, needs-revision, document preview |
| 8 | Configuration Checklist | `Onboarding / Configure` | incomplete, in-progress, complete |
| 9 | Website Preview | `Onboarding / Preview` | preview banner, unpublished state |
| 10 | Website Publish | `Onboarding / Publish` | confirm, blocked (verification pending), live |
| 11 | Transactional Emails | `Onboarding / Emails` | received, needs-revision, approved, rejected, published |

**Cross-cutting design requirements**

- Token validation: brand color, `--font-sans`, heading scale, input/button radii, spacing.
- Accessibility: focus rings, error text contrast, 44px touch targets, labeled inputs.
- Status badges for `account_request_status` and verification states.
- Admin dark-surface variant (match the existing `/admin` placeholder styling).

**Acceptance criteria**

- Tokens match the Tailwind theme; no hard-coded colors outside the palette.
- Error, empty, loading, and success states are explicit for every form.

---

## CPG-191 — Frontend

- **Type:** Subtask · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-189 ([MAN-DAS] Onboarding)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-191

### Request Account (`/request-account`)

- **FE-1 Components** — `OnboardingLayout`, `RequestAccountStepper`, `BusinessInfoForm` (business name, category, slug with live availability), `OwnerDetailsForm` (owner name, email, phone, address), `StaffSizeSelect`, `LicenseInput`, `NotesTextarea`, `SlugAvailabilityBadge`.
- **FE-2 Client state** — React Hook Form + Zod resolver; debounced `GET /api/account-requests/validate-slug`; `useActionState`/`useTransition` for submit; preserve values across steps.
- **FE-3 Loading/error** — per-field errors, slug spinner + suggestions, submit spinner, duplicate-slug toast, success screen with reference code.

### Plan Selection (wizard step 2)

- **FE-1 Components** — `PlanCardGrid` (Basic/Business/Enterprise), `PlanComparisonRow`, `SelectedPlanSummary`.
- **FE-2 Client state** — selected plan in the wizard store; disabled state for unavailable tiers; price formatting (PHP).
- **FE-3 Loading/error** — skeleton cards while tiers load; retry on fetch error; inline warning if no tier is selected.

### Verification Upload (wizard step 3)

- **FE-1 Components** — `VerificationUploader` (drag/drop + file picker), `DocumentTypeSelect`, `UploadedDocumentList`, `UploadProgress`, `DocumentPreview`.
- **FE-2 Client state** — request a signed upload URL from `POST /api/account-requests/[id]/verification`; direct upload to Supabase Storage; track per-file progress; allow remove/replace before submit.
- **FE-3 Loading/error** — file-size/type validation, upload retry, partial-failure summary, empty state.

### Application Status (`/request-account/status/[reference]`)

- **FE-1 Components** — `ApplicationStatusTimeline` (`pending → in_review → needs_revision → approved → provisioned`), `StatusBadge`, `RevisionCTA`, `ReferenceCodeCard`.
- **FE-2 Client state** — lookup by reference + email; refresh action; deep link from emails.
- **FE-3 Loading/error** — not-found state, expired reference, skeleton timeline.

### Reset Account Request (`/reset-request`)

- **FE-1 Components** — keep CPG-62 modes: `PasswordResetForm`, `ApplicationLookupForm`, `ReviseApplicationForm`, `ResendActivationButton`.
- **FE-2 Client state** — mode switcher; prefill from `?ref=`; token handling; validation.
- **FE-3 Loading/error** — invalid token, not-found application, success toast, resend cooldown.

### Admin Review Queue (`/admin/onboarding`)

- **FE-1 Components** — `OnboardingQueueTable`, `StatusFilterTabs`, `CategoryFilter`, `SearchInput`, `SlaBadge`, `Pagination`.
- **FE-2 Client state** — server-driven filters via search params; row click → detail; optimistic status refresh.
- **FE-3 Loading/error** — table skeleton, empty state, error banner, unauthorized redirect.

### Admin Application Detail (`/admin/onboarding/[id]`)

- **FE-1 Components** — `ApplicationSummary`, `VerificationDocumentList` (signed URLs), `AuditTimeline`, `ReviewerNotesForm`, `DecisionActions` (approve / reject / needs revision / suspend / archive), `ProvisionButton`.
- **FE-2 Client state** — decision confirm modal; reviewer notes; refresh after transition; guard double-submit.
- **FE-3 Loading/error** — skeleton, 404 for unknown id, error toast, disabled actions for terminal states.

### Configuration Checklist (`/onboarding/configure`)

- **FE-1 Components** — `OnboardingChecklist` (branding, services, staff, hours, booking rules), `ChecklistItem`, `ProgressRing`, `PreviewCTA`.
- **FE-2 Client state** — completion derived from tenant data; deep links to dashboard modules.
- **FE-3 Loading/error** — skeleton, empty state, blocked preview until required items complete.

### Website Preview (`/onboarding/preview`)

- **FE-1 Components** — `PreviewBanner` (`noindex`, "not published"), `TenantSitePreview`, `PublishCTA`.
- **FE-2 Client state** — render the tenant site with draft data; toggle desktop/mobile preview.
- **FE-3 Loading/error** — 404 if not provisioned; banner when verification is pending.

### Website Publish (`/onboarding/publish`)

- **FE-1 Components** — `PublishConfirmModal`, `PublishChecklist`, `LiveUrlCard`.
- **FE-2 Client state** — confirm calls `POST /api/account-requests/[id]/publish`; disable until verification is approved; copy live URL.
- **FE-3 Loading/error** — blocked state with reason, publish spinner, success with live link.

### Transactional Emails

- **FE-1 Components** — React Email (or HTML) templates: `RequestReceivedEmail`, `NeedsRevisionEmail`, `ApprovedEmail`, `RejectedEmail`, `PublishedEmail`.
- **FE-2 Client state** — n/a (server-rendered).
- **FE-3 Loading/error** — plain-text fallback; no broken links.

**Acceptance criteria**

All pages exist, match the approved Figma, and are responsive.
Forms use React Hook Form + Zod; errors are inline and accessible.
Every page has loading, empty, and error states.
Frontend calls only the existing contracts; no in-memory store usage remains.
`npm run lint`
 and 
`npm run typecheck`
 pass.

---

## CPG-192 — Backend

- **Type:** Subtask · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-189 ([MAN-DAS] Onboarding)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-192

Persist the onboarding flow, enforce tenant isolation, provision tenants on approval, gate publishing, and dispatch transactional emails. Replace the in-memory store with the repository in §5.3.

### Migration `supabase/migrations/00011_onboarding.sql`

- Enums:
  - `public.account_request_status` — `pending`, `in_review`, `needs_revision`, `approved`, `rejected`, `provisioned`, `cancelled`.
  - `public.business_category` — `dental`, `medical`, `wellness`, `salon`, `consulting`, `other`.
- `public.account_requests`: `id uuid pk`, `reference_code text unique not null`, `business_name text not null`, `category public.business_category not null`, `slug text unique not null`, `status public.account_request_status not null default 'pending'`, `owner_name text not null`, `owner_email text not null`, `phone text not null`, `address text not null`, `estimated_staff text check (estimated_staff in ('1-5','6-15','16-50','50+'))`, `license_or_tax_id text`, `notes text`, `reviewer_notes text`, `reviewed_by uuid` (FK → `profiles`), `reviewed_at timestamptz`, `reset_token_hash text`, `reset_requested_at timestamptz`, `revision_count int not null default 0`, `tenant_id uuid` (nullable FK → `tenants` on delete set null), `provisioned_at timestamptz`, `published_at timestamptz`, `created_at timestamptz`, `updated_at timestamptz`.
- `public.onboarding_events`: `id`, `account_request_id` (FK cascade), `from_status`, `to_status`, `actor_id uuid` (FK → `profiles`, nullable), `actor_email text`, `note text`, `created_at timestamptz default now()`.
- `alter table public.tenants add column if not exists published_at timestamptz;`
- Constraints/indexes: slug format regex, `unique (slug)`, `unique (reference_code)`, `unique (tenant_id)` where not null, `(status, created_at desc)`, `(owner_email)`.

### RLS, grants & storage

- `account_requests`: no anon access; platform admin select/update; a provisioned owner may select their own row via `tenant_id = public.get_my_tenant_id()`. Inserts use the service role.
- `onboarding_events`: insert-only via the service role; admin/owner read by parent.
- `tenants`: publish updates only via the service role.
- Storage bucket `verification-documents` (private): admin read; applicant upload via a server-generated signed URL; path `{account_request_id}/{doc_type}/{filename}`.
- `set_updated_at` trigger on `account_requests`.

### Repository & queries

- `src/lib/onboarding/repository.ts` — typed CRUD for `account_requests` and `onboarding_events`.
- Queries: `findByReference`, `findBySlug`, `listForAdmin({ status, search, page })`, `getWithDocuments(id)`, `getForOwner(tenantId)`.
- Slug availability: `select 1 from account_requests where slug = $1` + `RESERVED_SUBDOMAINS`.
- Replace `src/lib/account-request/store.ts`; delete `globalThis.__fidesOnboardingStore`.

### Server Actions / Route Handlers (API contracts)

| Method | Route | Purpose |
| --- | --- | --- |
| `POST` | `/api/account-requests` | Create + reserve slug + `request_received` email |
| `GET` | `/api/account-requests/validate-slug` | DB-backed slug availability |
| `GET` | `/api/account-requests` | Admin list (guarded) |
| `PATCH` | `/api/account-requests/[id]/status` | Admin transition + audit + email |
| `POST` | `/api/account-requests/[id]/verification` | Signed upload URL + metadata |
| `POST` | `/api/account-requests/[id]/provision` | Idempotent provisioning |
| `POST` | `/api/account-requests/[id]/publish` | Publish gate |
| `POST` | `/api/account-requests/reset` | Lookup/revise/resend; password reset via Supabase Auth |

> Preserve the existing request/response shapes in `src/lib/account-request/schema.ts` so the `DEMO.md` curl scripts keep working.

### Provisioning service (business logic)

1. Guard `status = 'approved'` and `tenant_id is null`.
2. Create the owner in Supabase Auth (admin client) with `app_metadata = { role: 'owner', tenant_id }`.
3. Insert `tenants` (`status = 'pending'`), `tenant_settings`, `subscriptions` (`trialing`).
4. Ensure `profiles` + `tenant_memberships` (owner) via `handle_new_user()`.
5. Update `account_requests` (`status = 'provisioned'`, `tenant_id`, `provisioned_at`).
6. Idempotency: `unique (tenant_id)` + early return on retry.

### Publish service

- Require an approved `verification_documents` row.
- Set `tenants.status = 'active'` and `tenants.published_at = now()`.
- The baseline tenant policy already hides non-`active` tenants from the public site.

### Email dispatch

- Templates: `request_received`, `needs_revision`, `approved`, `rejected`, `published`, `activation`, `password_reset` via `src/lib/mail/mailer.ts`.
- Send on every status transition; never block the transition on email failure (log + retry).

### Types, audit & tests

- `supabase gen types typescript --local > src/types/database.types.ts`.
- Every transition writes `onboarding_events` (actor id/email + timestamp).
- Two-tenant negative test: an owner cannot read another tenant's request or documents.
- Restart + multi-instance persistence test.

**Acceptance criteria**

`00011_onboarding.sql`
 applies cleanly after 
`00010`
; types regenerated.
No in-memory store remains; requests survive a server restart.
Provisioning is idempotent and creates exactly one tenant/settings/subscription/membership.
Publishing requires approved verification and sets 
`published_at`
.
Cross-tenant negative tests pass; 
`npm run lint`
 + 
`npm run typecheck`
 green.

---

## CPG-193 — [MAN-DAS] Calendar & Appointment Oversight

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-67 (Development Phase)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-193

---

## CPG-194 — Approved Design

- **Type:** Subtask · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-193 ([MAN-DAS] Calendar & Appointment Oversight)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-194

`Dashboard / Calendar` frames (day/week/month grid, appointment list, filters for status/staff/source, detail drawer, Add Appointment / Add Walk-in, approval/rejection/reschedule modals, conflict warning); desktop split-pane, tablet 2-column, mobile list-first; status/slot/modal token validation.

---

## CPG-195 — Frontend

- **Type:** Subtask · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-193 ([MAN-DAS] Calendar & Appointment Oversight)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-195

- `FE-1` Components: `CalendarWorkspace`, `CalendarGrid`, `AppointmentListPanel`, `AppointmentCard`, `AppointmentDetailDrawer`, `StatusActionBar` (approve/reject/cancel/check-in/start/complete/no-show), `RescheduleModal`, `AddAppointmentModal`, `AddWalkInShortcut`, `ConflictWarning`.
- `FE-2` Client state: `useCalendarAppointments(range, filters)` with a Supabase Realtime subscription to `appointments`; optimistic updates; slot re-fetch on reschedule.
- `FE-3` Loading/error: skeletons, empty-day, stale-slot conflict, disabled terminal states.

---

## CPG-196 — Backend

- **Type:** Subtask · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-193 ([MAN-DAS] Calendar & Appointment Oversight)
- **Linked GitHub PRs:** [#26 (MERGED)](https://github.com/kemdav/Fides/pull/26)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-196

- `BE-1` Reads `appointments`, `appointment_services`, `appointment_status_history`, `qr_passes`, `customers`, `staff_members`, `services` (from `00003`–`00006`).
- `BE-2` Server Actions: list/detail + the full status transition set + `rescheduleAppointment`, `createManualAppointment`, `createWalkInAppointment`, with Zod schemas.
- `BE-3` Status machine (`pending_approval → confirmed → checked_in → in_service → completed` + terminals), reschedule re-validates via the Availability Engine with `FOR UPDATE` locks, audit writes, `source` rules, customer notifications.
- `BE-4` Wire + verify Realtime, reschedule safety, terminal-state guards.

---

## CPG-197 — [Authentication] Login Pages

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-67 (Development Phase)
- **Linked GitHub PRs:** [#17 (MERGED)](https://github.com/kemdav/Fides/pull/17)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-197

Provide three distinct, role-appropriate login experiences so that each Fides audience signs in to the correct surface with the right branding, permissions, and post-login destination:

1. **Service Provider Login** — the business owner (`owner`) signs in to manage their business.
2. **Provider User Login** — staff and receptionists (`staff`, `receptionist`) sign in to the same dashboard with restricted access.
3. **Fides Admin Login** — platform administrators (`admin`) sign in to the internal admin portal.

Today all roles share a single `/login` page (`src/app/login/page.tsx` + `login-form.tsx`) that also carries sign-up and forgot-password tabs. These tickets split the login experience per surface, add tenant branding where appropriate, harden the admin entry point, and make role/tenant validation explicit.

| Login surface | Role(s) | Recommended host / route | Post-login redirect | Forgot password |
| --- | --- | --- | --- | --- |
| Service Provider Login | `owner` (`client_owner`) | `fides.app/login` | `[tenant].fides.app/dashboard` | `fides.app/login?tab=forgot` |
| Provider User Login | `staff`, `receptionist` (`client_user`) | `[tenant].fides.app/login` | `[tenant].fides.app/dashboard` | Tenant-branded forgot flow |
| Fides Admin Login | `admin` (`fides_admin`) | `admin.fides.app/login` | `admin.fides.app/admin` | Admin-only forgot flow |

- **Validation:** reuse `loginSchema` (`email` + `password`) from `src/lib/validations/auth.ts`.
- **Error mapping:** reuse `mapAuthError()` and `AUTH_ERROR_MESSAGES` (`invalid credentials`, `unverified email`, `rate limited`, `suspended business`, `tenant mismatch`, `unauthorized role`, default).
- **No user enumeration:** always return the generic "Invalid email or password." for credential failures.
- **Email verification:** block sign-in until `email_confirmed_at` is set; show the verification prompt (existing behaviour).
- **Suspended tenant:** block sign-in and sign out immediately (existing `login` action logic).
- **Tenant mismatch:** if the authenticated user is not a member of the host-resolved tenant, deny with `TENANT_MISMATCH`.
- **Role guard:** reject credentials that authenticate but do not hold the role required by the surface (`UNAUTHORIZED_ROLE`).
- **Rate limiting:** surface HTTP 429 / Supabase rate-limit errors with `RATE_LIMITED`; consider a CAPTCHA on repeated failures.
- **Session:** Supabase SSR cookies refreshed by `src/lib/supabase/middleware.ts` via `src/proxy.ts`; no tokens in URLs.
- **Redirects:** support `?redirect=` with an **allow-list** (internal paths only) to prevent open redirects.
- **Accessibility:** labelled inputs, focus-visible states, `aria-live` error announcements, show/hide password, correct `autocomplete` (`email`, `current-password`).
- **Branding:** tenant-host login uses `tenants.logo_url` / `brand_color` / `accent_color`; platform login uses Fides brand; admin login uses the dark admin theme.
- **Audit:** record admin sign-in events (who/when/result) for the admin surface.

---

## CPG-198 — Approved Design

- **Type:** Subtask · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-197 ([Authentication] Login Pages)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-198

Design the three login surfaces and their shared states before implementation. Each surface must use the correct brand context (Fides platform, tenant brand, or admin dark theme) and show all form, error, loading, and security states.

**Figma frames**

| Surface | Frames (Desktop-1440 / Mobile-390) | Required states |
| --- | --- | --- |
| Service Provider Login | `Auth / Provider / Login` | default, focused, field error, submitting, invalid credentials, unverified email, rate-limited, success redirect |
| Provider User Login | `Auth / Tenant User / Login` | default, tenant-branded, error, submitting, suspended business, tenant mismatch |
| Fides Admin Login | `Auth / Admin / Login` | default, error, submitting, MFA challenge, unauthorized role, success |
| Shared | `Auth / Forgot Password`, `Auth / Reset Password`, `Auth / Show Password` | default, sent confirmation, expired link, success |

**Design requirements**

- Email + password fields, show/hide password, `Forgot password?` link, primary submit.
- Clearly distinguish the three surfaces: platform brand, tenant logo/brand color, admin dark surface.
- Error banner anatomy (icon + message + recovery hint) and inline field errors.
- Loading/submitting state with disabled inputs and a spinner.
- `Redirecting…` success state.
- Optional "Remember me" if session policy requires it.
- No sign-up links on the login surfaces (registration lives in the onboarding epic).
- Responsive layout (mobile-first form, centered card on desktop).
- Accessibility annotations: focus order, error announcements, contrast, touch targets.

**Acceptance criteria**

- All frames in the table above exist with desktop + mobile variants.
- Each surface shows its correct brand context (platform / tenant / admin).
- Every error and loading state is explicitly designed.
- Tokens match the design system (color, type, spacing, radii).

---

## CPG-199 — Service Provider Login

- **Type:** Subtask · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-197 ([Authentication] Login Pages)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-199

Let a business owner sign in to manage their business. This is the platform-level entry point for providers; after authentication the owner is redirected to their tenant dashboard.

**Frontend**

- Route: `fides.app/login` (or `/login` on the platform host).
- Component: `ProviderLoginForm` (adapt `src/app/login/login-form.tsx`), reusing the shared input/button primitives.
- Fields: email, password, show/hide password, `Forgot password?`.
- Error/info banners driven by `?error=` / `?message=` query params (existing pattern).
- Submitting state, disabled inputs, accessible error announcements.
- On success, redirect to the owner's tenant dashboard (or `?redirect=` if allow-listed).

**Backend**

- Reuse/extend `login()` in `src/app/actions/auth.ts`:
  - `supabase.auth.signInWithPassword({ email, password })`.
  - Block unverified email (`email_confirmed_at`).
  - Load `profiles.role` + `profiles.tenant_id` and `tenant_memberships`.
  - Require `role = 'owner'` (or an owner membership) for this surface; otherwise sign out and return `UNAUTHORIZED_ROLE`.
  - Resolve the owner's tenant; block if all memberships are `suspended` (existing logic).
  - Redirect to `[tenant].fides.app/dashboard` (support multi-tenant owners by picking the host tenant or a chooser).
- `forgotPassword` / `updatePassword` reuse `requestPasswordReset()` / `updatePassword()`.
- Zod `loginSchema`; `mapAuthError()` for all failures.

**Acceptance criteria**

- Owner can sign in and lands on their tenant dashboard.
- Unverified email, wrong password, rate limit, and suspended business show the correct messages.
- A non-owner (staff/receptionist/admin) cannot enter through this surface.
- `?redirect=` only accepts internal allow-listed paths.
- `npm run lint` + `npm run typecheck` pass; cross-tenant negative test attached.

---

## CPG-200 — Provider User Login

- **Type:** Subtask · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-197 ([Authentication] Login Pages)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-200

Let provider staff and receptionists sign in to their business dashboard from the tenant's own subdomain, with tenant branding and role-scoped access. This is the front-desk entry point.

**Frontend**

- Route: `[tenant].fides.app/login` (tenant host).
- Component: `TenantUserLoginForm` — the same form anatomy as the provider login, but branded with `tenants.logo_url`, `brand_color`, and `accent_color`.
- Show the tenant name/logo so the user knows which business they are signing in to.
- Fields: email, password, show/hide password, `Forgot password?`.
- Error/info banners: invalid credentials, unverified email, rate-limited, suspended business, tenant mismatch.
- Submitting state, disabled inputs, accessible error announcements.

**Backend**

- Resolve the tenant from the request host via `resolveTenantFromHostname()` / the `x-fides-tenant` header (`src/lib/tenant/*`).
- Reuse/extend `login()`:
  - `supabase.auth.signInWithPassword()`.
  - Block unverified email.
  - Verify membership: the authenticated user must be a member of the resolved tenant (`profiles.tenant_id = tenant.id` or a row in `tenant_memberships`); otherwise sign out and return `TENANT_MISMATCH`.
  - Require `role in ('staff','receptionist')` for this surface; otherwise `UNAUTHORIZED_ROLE`.
  - Block if the resolved tenant `status = 'suspended'` (existing check).
  - Redirect to `/dashboard` on the same tenant host.
- `forgotPassword` / `updatePassword` reuse the existing actions, scoped to the tenant host.
- Zod `loginSchema`; `mapAuthError()`.

**Acceptance criteria**

- A staff/receptionist member signs in on `[tenant].fides.app` and lands on `/dashboard`.
- The login page uses the tenant's logo and brand colors.
- A user from another tenant is denied with `TENANT_MISMATCH` (cross-tenant negative test).
- A suspended tenant is denied and signed out.
- An owner or admin cannot enter through this surface.
- `npm run lint` + `npm run typecheck` pass.

---

## CPG-201 — Fides Admin Login

- **Type:** Subtask · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-197 ([Authentication] Login Pages)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-201

Provide a separate, hardened login for Fides platform administrators on the admin host. It must not be reachable from tenant or public hosts, must reject non-admin credentials, and should support multi-factor authentication.

**Frontend**

- Route: `admin.fides.app/login` (admin host; `admin` is already a reserved subdomain in `src/lib/tenant/constants.ts`).
- Component: `AdminLoginForm` using the dark admin theme (matches `/admin`).
- Fields: email, password, show/hide password, `Forgot password?`.
- States: default, error, submitting, **MFA challenge** (TOTP/authenticator code), unauthorized role, success.
- No sign-up link, no tenant branding, no social login.
- Clear "Fides Platform Administrators only" notice.

**Backend**

- Reuse/extend `login()` but guard hard:
  - `supabase.auth.signInWithPassword()`.
  - Block unverified email.
  - Require `profiles.role = 'admin'` (and/or `is_platform_admin()`); otherwise sign out and return `UNAUTHORIZED_ROLE`.
  - Enforce MFA (Supabase MFA/TOTP) if enabled; redirect to the MFA challenge step.
  - Redirect to `/admin` on success.
  - Record an audit entry for the sign-in attempt (who/when/result).
- Rate limiting + optional CAPTCHA after repeated failures.
- `forgotPassword` reuses `requestPasswordReset()` with an admin-only redirect.
- Zod `loginSchema`; `mapAuthError()`.

**Acceptance criteria**

An admin signs in on 
`admin.fides.app/login`
 and lands on 
`/admin`
.
A non-admin (owner/staff/receptionist) is rejected with 
`UNAUTHORIZED_ROLE`
.
The admin login is not reachable from 
`fides.app`
 or tenant hosts.
MFA challenge works when enabled (and is documented as required/optional).
Sign-in attempts are audited; rate limiting is enforced.
`npm run lint`
 + 
`npm run typecheck`
 pass.

---

## CPG-202 — [Booking Portal] Service

- **Type:** Task · **Status:** Done *(previously: In Review)* · **Priority:** Medium
- **Assignee:** 12 STEM D- Duran, Excel · **Reporter:** Kem Philip S. David
- **Parent:** CPG-67 (Development Phase)
- **Dates:** Due — · Created 2026-11-22 · Updated 2026-11-29
- **Linked GitHub PRs:** [#44 (MERGED)](https://github.com/kemdav/Fides/pull/44)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-202

When a customer clicks **"Select service"** on a service card — either in the featured-services grid on the Home page or in the full catalog on the Services page — they must land on the booking flow screen at `/[slug]/book` with that service **pre-selected**, then continue through staff → date/time → review before submitting.

Today the click is a dead end:

- `src/lib/storefront/mappers.ts` (line 21) sets every card's `href` to `/${slug}/services` — it sends the customer *back to the list they just clicked from*.
- `src/lib/supabase/queries.ts` (`toServiceCardData`, line 166) repeats the same `/${slug}/services` mapping.
- `src/components/storefront/storefront-data.ts` (demo `ALL_SERVICES`) uses `href: "#book"`, which no element on the storefront currently owns.
- There is **no **`book`** route** under `src/app/(site)/[slug]/` at all (only `/`, `/about`, `/services`, `/contact`).

Requirements:

- **Tenant isolation:** resolve the tenant via the existing helper used by the storefront (`getTenantBySlug` from `src/lib/supabase/queries.ts`, or the `src/lib/storefront/queries.ts` composite helpers). Render `notFound()` when the slug does not resolve to an `active` tenant (layout already enforces this).
- **Reuse existing components:** `StorefrontHeader`, `StorefrontFooter`, `getStorefrontNav`, and the `ServiceCard`/`ServicesList` data shape. Do not create a parallel data layer.
- **Deep link is additive:** `?service=<id>` pre-selects step 1. An invalid / missing id falls back to the unfiltered service step (never a 500 or blank screen).
- **Naming:** kebab-case files (`booking-stepper.tsx`, `date-time-slot-step.tsx`), server actions named by verb (`getAvailableSlots`, `previewAppointmentConflict`), Zod schemas in `src/lib/validations/<domain>.ts` (per `DEVELOPMENT_PHASE_BREAKDOWN.md` §2).
- **Accessibility:** each step is keyboard-navigable; the stepper exposes an `aria-current` step; the slot grid exposes selected/disabled states; destructive/empty states do not rely on colour alone.
- **Performance:** the availability query must answer within the §2.4 SRS ceiling (≈500 ms for a 30-day view).
- **Definition of Done (per subtask):** `npm run lint` and `npm run typecheck` green; `npm run dev` walkthrough of the card → `/book` deep link; screenshot/log of the pre-selected step.

---

## CPG-203 — Approved Design

- **Type:** Subtask · **Status:** Done · **Priority:** Medium
- **Assignee:** Eupinado, Maica C. · **Reporter:** Kem Philip S. David
- **Parent:** CPG-202 ([Booking Portal] Service)
- **Dates:** Due — · Created 2026-11-22 · Updated 2026-11-28
- **Original URL:** https://peteros.atlassian.net/browse/CPG-203

**Figma frames:** `Site / Book / Step1-Service`, `Step2-Staff`, `Step3-DateTime`, `Step4-Review`; progress indicator; slot grid; selected / disabled / empty slot states.

**Deliverables**

- Confirm the four-step progress indicator and the selected-service summary treatment.
- Ratify the deep-link convention (recommend query param `?service=<id>` over a path segment).
- Token validation for: the selected service chip, staff radio ("Specific Staff" vs "Any Available"), calendar day states, time-slot enabled / disabled / loading, and the review summary.

**Acceptance criteria**

 Frame set for all four steps + progress indicator signed off.
 Deep-link convention documented (query param vs path) and agreed with FE.
 Slot and step state tokens mapped to the Tailwind 
`@theme`
 block (
`src/app/globals.css`
).

---

## CPG-204 — Frontend

- **Type:** Subtask · **Status:** Done · **Priority:** Medium
- **Assignee:** Eupinado, Maica C. · **Reporter:** Kem Philip S. David
- **Parent:** CPG-202 ([Booking Portal] Service)
- **Dates:** Due — · Created 2026-11-22 · Updated 2026-11-28
- **Linked GitHub PRs:** [#38 (MERGED)](https://github.com/kemdav/Fides/pull/38), [#63 (MERGED)](https://github.com/kemdav/Fides/pull/63)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-204

**Route / files**

- New: `src/app/(site)/[slug]/book/page.tsx` — server component; resolve tenant + service/staff data, then render the stepper.
- New components under `src/components/storefront/` (kebab-case): `booking-stepper.tsx`, `service-select-step.tsx`, `staff-select-step.tsx`, `date-time-slot-step.tsx`, `review-step.tsx`, `slot-picker.tsx`.
- Export the new components from `src/components/storefront/index.ts`.

**FE-1 · Route + shell**

- `book/page.tsx` mirrors the existing page pattern (`params: Promise<{ slug: string }>`, `notFound()` guard, `generateMetadata`, `getStorefrontNav`).
- Render `StorefrontHeader` (with `activeHref` on Services/Book, `bookHref` set to `/${slug}/book`) and `StorefrontFooter`.
- Read the `searchParams` `service` value and pass it to the stepper as the initial selection.

**FE-2 · Stepper components**

- `BookingStepper` renders 4 steps with a progress indicator: **Service → Staff → Date/Time → Review**.
- `ServiceSelectStep` — list the tenant's services (reuse the `ServiceCardData` / `StorefrontService` shape); the deep-linked service is pre-selected.
- `StaffSelectStep` — radio **"Specific Staff"** (pick one from `getStorefrontStaff`) vs **"Any Available"**.
- `DateTimeSlotStep` — month calendar + time-slot grid fed by `getAvailableSlots` (see §7); disabled slots render inert.
- `ReviewStep` — read-only summary (service, staff/"Any available", date, time, price). Submitting moves to the §2.5 confirmation screen (separate ticket).

**FE-3 · Client state**

- `useBookingFlow()` reducer holding `{ serviceId, addonIds[], staffId | null, date, slotStart }` (addons reserved for future use).
- Debounced slot re-fetch when `date` or `staffId` changes; keep the previous grid visible while loading.
- Per-step validation (a step cannot advance without its required selection).

**FE-4 · Loading / error / empty**

- Slot-grid skeleton while the availability query resolves.
- "No slots available for this day" empty state with a next-available-day nudge.
- Toast + inline message on a stale-slot conflict (slot taken between fetch and submit).

**Acceptance criteria**

 Clicking 
**"Select service"**
 on Home 
**and**
 on the Services page navigates to 
`/[slug]/book?service=<id>`
 and step 1 shows that service pre-selected.
 Missing/invalid 
`?service=`
 falls back to the unfiltered service step (no error screen).
 All four steps advance/back correctly; the progress indicator reflects the current step.
 Slots render, disable, and reload on date/staff change; empty-day state and skeleton appear.
 Header/footer and tenant branding render as on the sibling storefront pages.
 
`npm run lint`
 + 
`npm run typecheck`
 pass.

---

## CPG-205 — Backend

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Assignee:** 12 STEM D- Duran, Excel · **Reporter:** Kem Philip S. David
- **Parent:** CPG-202 ([Booking Portal] Service)
- **Dates:** Due — · Created 2026-11-22 · Updated 2026-11-27
- **Original URL:** https://peteros.atlassian.net/browse/CPG-205

**Data / queries**

- **BE-1:** Extend `src/lib/storefront/queries.ts` with `getBookPageData(slug, serviceId?)` returning `{ tenant, services, staff, selectedService }`, reusing `getStorefrontTenant`, `getStorefrontServices`, and `getStorefrontStaff`.
- **BE-2:** New availability query / server action `getAvailableSlots({ tenantId, serviceId, staffId, date })` and `previewAppointmentConflict(input)`; Zod `SlotQuerySchema`, `BookingDraftSchema` in `src/lib/validations/`.
- **BE-3:** Availability Engine (per §2.4): union staff working shifts (`shifts`, `business_hours`) minus `breaks` / `leaves` / `business_closures`; filter staff by `staff_service_skills`; compute windows from `services.duration_minutes` **+ buffer**; exclude overlapping `appointments`; "Any Available" auto-assigns the first eligible staffer. Must return a 30-day view within the SRS 3.4 latency ceiling.
- **BE-4:** Fix the card mapping so the deep link is real — update `toStorefrontServiceCard` (`src/lib/storefront/mappers.ts:21`), `toServiceCardData` (`src/lib/supabase/queries.ts:166`), and the demo `ALL_SERVICES` (`src/components/storefront/storefront-data.ts`) to emit `/${slug}/book?service=<serviceId>` (give demo entries stable ids or route them to `/${slug}/book` without a selection).

**Acceptance criteria**

 
`getAvailableSlots`
 returns correct slots for a service/staff/date and excludes conflicts, breaks, leaves, and closures.
 "Any Available" resolves to a concrete eligible staffer.
 Every service card on Home and Services links to a working 
`/[slug]/book`
 destination.
 Cross-tenant negative test: a service id from another tenant is rejected, not leaked.
 
`npm run lint`
 + 
`npm run typecheck`
 pass; types regenerated if any migration is added.

---

## CPG-206 — [MAN-DAS] Onboarding - Website Settings

- **Type:** Task · **Status:** Done *(previously: To Do (Development))* · **Priority:** Medium
- **Assignee:** giochristian04 · **Reporter:** Kem Philip S. David
- **Dates:** Due — · Created 2026-11-24 · Updated 2026-11-26
- **Linked GitHub PRs:** [#36 (CLOSED)](https://github.com/kemdav/Fides/pull/36), [#37 (MERGED)](https://github.com/kemdav/Fides/pull/37), [#69 (MERGED)](https://github.com/kemdav/Fides/pull/69)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-206

A tenant is approved in `/admin/verification`, which creates the `tenants` row and a **bare** `tenant_settings` row (`display_name`, `currency`, `locale` only — see `applications/service.ts:601`). Branding, homepage copy, hours and SEO are all empty, so the customer site renders with fallbacks. The only way to fix it today is the **dense, tabbed Website Settings editor** (`src/components/merchant/website-settings/website-settings-view.tsx`) — aimed at returning users, not a first-time owner. On top of that, its route wiring is broken.

This ticket adds a **guided, linear setup wizard** that walks a newly approved owner through the website essentials — logo, colors, typography, homepage content, business details, address, optional SEO, live preview, publish — using plain language, smart defaults, autosave and a live preview. The existing Website Settings editor stays as the ongoing "advanced" editor.

### What exists and will be reused

- **Fields & schema:** `WebsiteSettingsData` (`src/components/merchant/website-settings/types.ts`) — businessName, logoUrl, logoInitials, typography, main/secondary/accent colors, headline, supportingMessage, coverPhoto, show toggles, category, about, email, phone, instagram, address, hours, timezone, subdomain, customDomain, pageTitle, metaDescription, allowIndexing, social title/description.
- **Validation:** `websiteSettingsSchema`, `subdomainSchema`, `HEX_COLOR_REGEX`, `MAX_FILE_SIZES` (`src/lib/validations/website-settings.ts`).
- **Server actions** (`src/app/actions/website-settings.ts`, owner-gated via `authenticateOwner`):
  - `getWebsiteSettingsAction()` → `{ live, draft }` merged with tenant branding fallbacks.
  - `saveWebsiteDraftAction(data)` → upserts `tenant_settings.draft_settings`.
  - `publishWebsiteSettingsAction(data?)` → commits `tenants` (name, slug, brand/secondary/accent color, address, phone, timezone, logo_url) + `tenant_settings` (all content, `is_published`, `published_at`) and clears the draft.
  - `discardWebsiteDraftAction()`, `uploadTenantMediaAction()`, `updateTenantSubdomainAction()`, `checkCustomDomainDnsAction()`.
- **Preview & modals:** inline preview panel + `LivePreviewModal`, `ColorPickerModal`, `PublishReviewModal`, `PublishedModal`, `DraftSavedModal`, `ChangeAddressModal`, `ConnectDomainModal`.

### Data model (already migrated)

- `tenants`: `logo_url`, `brand_color`, `secondary_color`, `accent_color`, `address`, `phone`, `timezone`, `status`.
- `tenant_settings`: `display_name`, `typography`, `headline`, `tagline`, `supporting_message`, `cover_photo_name/url`, `show_featured_services`, `show_contact_details`, `business_category`, `about`, `business_email`, `phone_number`, `instagram`, `street_address`, `city_province`, `postal_code`, `hours_mon_fri/sat/sun`, `time_zone`, `show_opening_hours`, `custom_domain*`, `page_title`, `meta_description`, `allow_indexing`, `social_title`, `social_description`, `draft_settings`, `is_published`, `published_at`.
- No new schema is strictly required; a small optional marker column (e.g. `tenant_settings.setup_completed_at`, `setup_dismissed_at`) is recommended for completion/resume.

### Wiring gaps to fix as part of this ticket

- Merchant sidebar + booking-settings link to `/[slug]/dashboard/settings/website`, but **that page does not exist** → 404.
- `/dashboard/settings/website` is a legacy redirect back to `/[slug]/dashboard`.
- The only page rendering the editor is standalone `/website-settings`, which passes **no props** (demo defaults) and never calls `getWebsiteSettingsAction`.

This ticket should leave the workspace with one working, tenant-scoped website route (the wizard + the advanced editor), so no dead links remain.

## Proposed experience - A setup your website thing

A distraction-free, full-screen flow (no merchant sidebar) with a persistent progress bar, a live preview, autosave, and a single obvious next action. Target: a first-time owner finishes the required steps in **under ~5 minutes** using defaults.

| # | Step | Purpose (plain-language title) | Fields (reused) | Required |
| --- | --- | --- | --- | --- |
| 0 | Welcome | "Let's get your website ready" — what you'll set up, ~4 min, everything editable later | — | — |
| 1 | Brand identity | "Make it yours" | logo upload + initials, display name, typography pairing, main/secondary/accent colors (60/30/10) with presets | Logo **or** initials; colors + typography |
| 2 | Homepage | "Say hello to your customers" | headline, supporting message, cover photo, show-featured-services, show-contact-details | Headline |
| 3 | Business details | "Help customers find and reach you" | category, about, business email, phone, Instagram, street/ city/ postal, hours (M–F/Sat/Sun), timezone, show-opening-hours | Email/phone; hours optional |
| 4 | Website address | "Your link to share" | subdomain (live availability), copy link; custom domain collapsed under "Advanced" | Subdomain (already set at approval → confirm) |
| 5 | Search & sharing (optional) | "Look good on Google and social" | page title, meta description, allow indexing, social title/description | Optional — "Skip for now" |
| 6 | Preview & publish | "See it, then go live" | full-page preview + device toggle, completion checklist, publish | — |
| + | Optional deep links | "Add your first services" / "Invite your team" | links to dashboard modules (not built here) | Optional |

### Step behaviour (applies to all steps)

- **One decision per screen.** Each step has a title, a one-sentence "why this matters", and inline examples/placeholders drawn from the tenant's approved business name/category.
- **Live preview** on the right (desktop + mobile toggle) that updates as the owner types — reuse the preview markup currently inside `website-settings-view.tsx` (extract it, don't duplicate).
- **Smart defaults:** suggest a 3-color palette from a small preset set, default typography pairing `Ovo + Mulish`, prefill headline from the approved business category, prefill contact/hours from the application if captured.
- **Autosave draft** on step change / debounce via `saveWebsiteDraftAction`; a small "Saved just now / Saving…" indicator; "Save & continue" also available.
- **Back / Continue**, "Skip for now" where noted, and a persistent "You can change any of this later in Website settings" note.
- **Resume:** if the owner leaves, reopening the wizard restores the draft + last step.
- **Exit:** "Finish later" opens a dashboard banner/toast; the dashboard keeps a "Finish setting up your website" prompt until complete.

### Publish gating (step 6)

- Publish stays disabled until **required setup is complete**: logo *or* initials, colors + typography set, homepage headline, business email/phone, subdomain confirmed, and **at least 1 active service** exists (otherwise the site has nothing to book).
- Show a **blocked state with reasons** (e.g. "Add at least one service to publish") and a deep link to fix each.
- On publish, call `publishWebsiteSettingsAction` (commits `tenants` + `tenant_settings`, sets `is_published`/`published_at`, clears draft) and show the live URL with **Copy** and **View site**.
- If verification is pending/suspended, show the appropriate banner and keep publish disabled).

## Components

New (kebab-case, under `src/components/onboarding/website-setup/`):

| Component | Responsibility |
| --- | --- |
| `setup-wizard.tsx` | Orchestrator: step state, autosave, navigation, validation, resume |
| `setup-progress.tsx` | Progress bar + "Step n of 6" + completion ring |
| `step-welcome.tsx` | Intro, time estimate, "what you'll set up" |
| `step-brand-identity.tsx` | Logo/initials, display name, typography, 3-color palette |
| `step-homepage.tsx` | Headline, supporting message, cover photo, toggles |
| `step-business-details.tsx` | Category, about, contact, address, hours, timezone |
| `step-website-address.tsx` | Subdomain + live availability, copy link; advanced custom domain |
| `step-search-sharing.tsx` | Page title, meta, indexing, social preview |
| `step-preview-publish.tsx` | Full preview + checklist + publish |
| `live-site-preview.tsx` | Extracted, shared preview (used by wizard and editor) |
| `logo-uploader.tsx`, `color-palette-picker.tsx`, `typography-select.tsx` | Small, reusable inputs |
| `completion-checklist.tsx` | Required/optional items with deep links |

Reuse (do not rebuild): `ColorPickerModal`, `LivePreviewModal`, `PublishReviewModal`, `PublishedModal`, `DraftSavedModal`, `ChangeAddressModal`, `ConnectDomainModal`, the preview markup in `website-settings-view.tsx`, and the `AdminButton`/`Surface`/`PageContent` primitives.

## Data & server actions

No new editor logic — the wizard is another view over the same data:

| Need | Use |
| --- | --- |
| Load live + draft settings | `getWebsiteSettingsAction(tenantId?)` → `{ live, draft }`; seed form from `draft ?? live` |
| Autosave / Save & continue | `saveWebsiteDraftAction(form, tenantId?)` (validates with `websiteSettingsSchema`) |
| Media upload (logo, cover) | `uploadTenantMediaAction(formData, tenantId?)` |
| Change subdomain | `updateTenantSubdomainAction` (uses `subdomainSchema` + `RESERVED_SUBDOMAINS` + uniqueness) |
| Custom domain (advanced) | `checkCustomDomainDnsAction` / `ConnectDomainModal` |
| Publish | `publishWebsiteSettingsAction(form, tenantId?)` |
| Discard | `discardWebsiteDraftAction` |

New thin actions (backend subtask):

- `getWebsiteSetupStateAction()` → `{ subdomain, published, hasLogo, hasBrandColors, hasHeadline, hasContact, serviceCount, completion: {…}, publishedAt }` for the progress/checklist/publish gate.
- `checkSubdomainAvailabilityAction(slug)` → DB-backed availability (reserved list + `tenants` uniqueness) for the address step, debounced.
- Optional: `markWebsiteSetupCompleteAction()` / `dismissSetupAction()`.

---

## CPG-207 — Approved Design

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Parent:** CPG-206 ([MAN-DAS] Onboarding - Website Settings)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-207

- Figma frames for each step (desktop 1440 / mobile 390), including welcome, brand identity (with palette presets), homepage, business details, address, optional SEO, and preview/publish.
- States: default, focused, validation error, uploading, saving, saved, publish-blocked (with reasons), publishing, published.
- Define the preset palettes and typography pairings offered as "smart defaults".
- Annotate accessibility (focus order, switch/combobox semantics, contrast).
- **Acceptance:** frames + states signed off; preset lists approved; mobile layouts confirmed.

---

## CPG-208 — Frontend

- **Type:** Subtask · **Status:** Done · **Priority:** Medium
- **Parent:** CPG-206 ([MAN-DAS] Onboarding - Website Settings)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-208

- New routes `/[slug]/onboarding/setup(+/preview,/publish)` under the tenant segment; owner guard; `?step=` resume.
- Implement the components; extract `live-site-preview.tsx` from the existing editor and reuse it in **both** places (no duplicate preview markup).
- Wire to the existing actions; autosave on step change/debounce; inline validation via `websiteSettingsSchema`.
- Progress + completion checklist; publish gating with reasons and deep links.
- Fix the route wiring: make `/[slug]/dashboard/settings/website` render the advanced editor with real tenant data; redirect `/website-settings` and `/dashboard/settings/website` to tenant-scoped routes.
- Add the dashboard entry card/banner ("Finish setting up your website") until complete.
- **Acceptance:** a newly approved owner can go from empty settings to a published site using only the wizard; every nav link resolves; responsive + keyboard-accessible; `npm run lint` + `npm run typecheck` green.

---

## CPG-209 — Backend

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Parent:** CPG-206 ([MAN-DAS] Onboarding - Website Settings)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-209

- `getWebsiteSetupStateAction()` returning completion flags + `serviceCount` + `published`/`publishedAt`.
- `checkSubdomainAvailabilityAction(slug)` — reserved list (`RESERVED_SUBDOMAINS`) + `tenants.slug` uniqueness (case-insensitive), debounced.
- Extend/confirm the publish path so **publishing is blocked** unless: required profile fields set (logo/initials, colors, typography, headline, contact) **and** `serviceCount >= 1`; return structured reasons the UI can render.
- Optional completion persistence: add `tenant_settings.setup_completed_at` / `setup_dismissed_at` via an idempotent `alter table … add column if not exists` migration; set on finish/dismiss.
- Keep `publishWebsiteSettingsAction` as the single commit point (it already updates `tenants` + `tenant_settings`, sets `is_published`/`published_at`, clears draft, and revalidates paths).
- **Acceptance:** state action returns correct completion for a freshly approved tenant and a fully configured one; publish returns actionable reasons when blocked and succeeds when complete; owner-only authorization preserved; types regenerated if a column is added.

---

## CPG-210 — [PROV-WEB]  Customer Authentication, Registration & Account Access

- **Type:** Task · **Status:** Done *(previously: To Do (Pages Development))* · **Priority:** Medium
- **Assignee:** Unassigned · **Reporter:** Kem Philip S. David
- **Dates:** Due — · Created 2026-11-26 · Updated 2026-11-27
- **Linked GitHub PRs:** [#45 (CLOSED)](https://github.com/kemdav/Fides/pull/45), [#76 (CLOSED)](https://github.com/kemdav/Fides/pull/76), [#82 (MERGED)](https://github.com/kemdav/Fides/pull/82)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-210

Fides already supports merchant owners (`/login`, `/register`), invited staff (`/staff-access`), and Fides platform admins (`/admin/login`), and staff can even send a walk-in customer an activation invite (`/invite/customer/[token]`). However, **no customer can sign in, register on a storefront, reset their password, or reach a customer account area**.

After a walk-in customer completes `/invite/customer/[token]`, `acceptCustomerInviteAction()` creates a Supabase Auth user with `role = 'customer'` and links `customers.profile_id`, then renders only a "Visit {businessName}" link back to `/[slug]`. There is no customer sign-in page, no self-registration page, no sign-in or account button in `StorefrontHeader`, and no `/[slug]/my-appointments` or `/[slug]/profile` route. Attempting to use `/login` fails immediately because `/login` rejects any profile whose `role !== "owner"` and requires an approved `account_applications` row.

| Area | Status | Verified evidence (`file:line`) | Gap / risk |
| --- | --- | --- | --- |
| Owner login (`/login`) | Owner-only | `src/app/login/page.tsx:22-25`, `src/app/actions/auth.ts:34-56`, `src/lib/applications/service.ts:1025-1031` | Rejects `profile.role !== "owner"` (`AUTH_ERROR_MESSAGES.NOT_OWNER`) and requires an approved `account_applications` row via `getAccountAccess()`. Customers cannot use it. |
| Business registration (`/register`) | Owner-only | `src/app/register/page.tsx:9-11`, `src/lib/registration/schema.ts:62-100` | Multi-step business-owner application flow (legal ID, business address, subscription plan). No customer self-registration exists. |
| Staff & admin login | Separate surfaces | `src/app/staff-access/page.tsx:24-90`, `src/app/actions/staff-invitations.ts:183-243`, `src/app/admin/login/page.tsx:11-14` | Dedicated staff and admin sign-in routes exist; neither admits customers. |
| Customer login / registration / account routes | **Missing** | `src/app/(site)/[slug]/` contains only `layout.tsx`, `page.tsx`, `about/page.tsx`, `services/page.tsx`, `contact/page.tsx`, `dashboard/**` | Zero matches for `my-appointments`, `customer-login`, `/[slug]/login`, `/[slug]/register`, `/[slug]/profile`, or `/[slug]/notifications` in `src/`. |
| Walk-in invite activation | Exists (incomplete end) | `src/app/invite/customer/[token]/page.tsx:11-24`, `src/components/merchant/customers/customer-invite-accept-form.tsx:66-92`, `src/app/actions/customers.ts:1077-1306` | Sets password, creates/links auth user (`app_metadata.role = "customer"`), upserts `profiles`, sets `customers.profile_id`. **Gaps:** no session sign-in or link to customer login/account; no `limitByClient` rate limit; lines `1236-1273` overwrite an existing user's password and clobber `profiles.role = "customer"` on email match (unsafe if the email belongs to an owner/staff or another tenant's user). |
| Storefront header & nav | No auth entry point | `src/components/storefront/storefront-header.tsx:11-176`, `src/components/storefront/storefront-data.ts:16-23`, `src/components/storefront/storefront-footer.tsx:21-33` | Only renders Home, Services, About, Contact Us, Book Now. Storefront pages (`page.tsx`, `about/page.tsx`, `services/page.tsx`, `contact/page.tsx`) do not pass customer session state. |
| Customer schema & `app_role` | Partially ready | `supabase/migrations/20261111082032_customers.sql:26-47,150-157,246-248`, `supabase/migrations/20261121081131_customer_registry_invites.sql:21,29-35,61-134` | `customers.profile_id`, `UNIQUE (tenant_id, profile_id)`, `customer_invitations`, `app_role = 'customer'`, and `customers_self_select` / `customers_self_update` RLS exist. **Gap:** `20261121081131:35` granted `UPDATE (archived_at)` to `authenticated`, which could let a customer self-archive unless restricted. |
| `handle_new_user()` trigger | **Unsafe for public signup** | `supabase/migrations/20261003124122_baseline.sql:201-234` | Defaults `profiles.role` to `'owner'` whenever `raw_app_meta_data ->> 'role'` is null. Public `supabase.auth.signUp()` cannot set `app_metadata`, so self-registered customers would receive `role = 'owner'` unless signup uses service-role creation and/or the trigger is hardened. |
| Customer password reset | **Broken for customers** | `src/lib/auth/password-reset.ts:41-49`, `src/app/actions/auth.ts:136-151`, `src/app/auth/callback/route.ts:35-115`, `src/app/reset-password/page.tsx:16-35` | `findUser()` in `password-reset.ts` queries only `account_applications` (owners). `/auth/callback` and `updatePassword()` hardcode redirects to `/login` and `/dashboard`. |
| Appointments & notifications RLS for customers | **Missing / blocked** | `supabase/migrations/20261111081932_appointments.sql:204-217,313-396`, `supabase/migrations/20261122144200_staff_workspace_access.sql:23-119` | `appointments`, `appointment_services`, `appointment_status_history`, and `qr_passes` have **no customer-self RLS policy** (customers get 0 rows). `notifications` has FK `(tenant_id, recipient_id) -> tenant_memberships(tenant_id, profile_id)`, which blocks customer notifications because customers are not in `tenant_memberships`. |
| Proxy & redirect safety | Owner-only | `src/proxy.ts:10-26`, `src/lib/supabase/middleware.ts:7,34,56-61`, `src/lib/validations/auth.ts:20-27` | `PROTECTED_ROUTE_PREFIXES` only covers `["/dashboard"]` and redirects to `/login`. `safeRedirect()` line 26 falls through to `return value` instead of `fallback`; customer auth must not reuse it as-is. |

### Decisions (recommendations for sign-off)

1. **Customer identity model — Per-tenant customer records over a shared Supabase Auth user (Recommended):**
  - **Recommended:** Keep `auth.users` / `profiles` as the single underlying auth identity (Supabase Auth enforces globally unique emails in `auth.users`), and enforce **strict per-tenant customer scoping** via `public.customers (tenant_id, profile_id)` (which already has `UNIQUE (tenant_id, profile_id)` in `20261111082032_customers.sql:37`).
  - A customer can only access Tenant A's protected routes, appointments, and profile if they hold an active (`archived_at IS NULL`) `customers` row for `tenant_id = Tenant A`. Visiting Tenant B while signed in to Tenant A does **not** automatically enroll or expose any data on Tenant B (header shows "Sign in" / "Join {Tenant B}" or requires explicit enrollment/sign-in on Tenant B).
  - This keeps customer accounts strictly provider-specific (a customer can only reach their own records within that one provider) without forcing customers to invent separate emails for different salons/clinics on Fides.
  - Alternative (global customer identity across all tenants) is documented in §12 Open Question 1.
2. **Registration model — Storefront self-registration + walk-in invite activation (Recommended):**
  - **Recommended:** Support **both** self-serve customer registration at `/[slug]/register` (letting storefront visitors create an account directly on a provider's website) **and** existing staff-triggered walk-in invite activation at `/invite/customer/[token]` (preserving conditional walk-in registration initiated by front-desk staff).
  - Self-registration requires email verification (`email_confirmed_at` must be set before sign-in succeeds). Walk-in invite activation already proves email control via the single-use hashed token delivered by email, so it remains one-step activation, updated to link cleanly into `/[slug]/login` (or sign the customer straight in).

| Route | Auth requirement | Role / tenant guard | Post-action redirect | Branding |
| --- | --- | --- | --- | --- |
| `/[slug]/login` | Public (if already signed in as an active customer of `slug`, redirect to `safeRedirect` or `/[slug]/my-appointments`) | Active tenant (`tenants.status = 'active'`, else `notFound()`). On submit: verified email + active `customers` row for `tenant.id`. | Allow-listed `?redirect=` under `/[slug]/...` (e.g. `/[slug]/services` or `/[slug]/my-appointments`), default `/[slug]/my-appointments` (or `/[slug]` until Phase 2 ships) | Tenant theme via `(site)/[slug]/layout.tsx` |
| `/[slug]/register` | Public (if already signed in as active customer of `slug`, redirect to `/[slug]/my-appointments`) | Active tenant (`notFound()` if pending/suspended/missing). Rate-limited. | Stay on `/[slug]/register` with "Check your email to verify your account" confirmation state + resend button | Tenant theme |
| `/[slug]/forgot-password` | Public | Active tenant; rate-limited; no user enumeration | Confirmation state ("If an account exists for that email, we sent a reset link.") | Tenant theme |
| `/[slug]/reset-password` | Recovery session (from `/auth/callback?type=recovery&tenant=[slug]`) | Active tenant + valid recovery session (expired/missing session shows expired-link state with CTA back to `/[slug]/forgot-password`) | Sign out recovery session → `/[slug]/login?message=password_updated` | Tenant theme |
| `/invite/customer/[token]` (existing) | Public token | Valid, unconsumed, unexpired token hash; rate-limited | On success: primary CTA "Sign in to {businessName}" → `/[slug]/login` (or auto-sign-in → `/[slug]/my-appointments`) + secondary "Visit storefront" → `/[slug]` | Tenant-branded card |
| `/[slug]/my-appointments` *(Phase 2)* | Protected | `requireCustomerAccess(slug)` (unauth → `/[slug]/login?redirect=/[slug]/my-appointments`) | — | Tenant theme + `StorefrontHeader` |
| `/[slug]/profile` *(Phase 2)* | Protected | `requireCustomerAccess(slug)` (unauth → `/[slug]/login?redirect=/[slug]/profile`) | — | Tenant theme + `StorefrontHeader` |
| `/[slug]/notifications` *(Phase 2)* | Protected | `requireCustomerAccess(slug)` (unauth → `/[slug]/login?redirect=/[slug]/notifications`) | — | Tenant theme + `StorefrontHeader` |

### Guard separation across Fides surfaces

| Surface | Route(s) | Guard | Allowed actors |
| --- | --- | --- | --- |
| Platform owner auth | `/login`, `/register` | `getAccountAccess()` + `profiles.role === 'owner'` | Approved business owners |
| Staff auth | `/staff-access` | `staff_members.active` + `tenant_memberships` | Active `staff`, `receptionist`, `admin` |
| Platform admin auth | `/admin/login`, `/admin/*` | `requireAdminPortal()` (`ADMIN_ACCOUNTS` cookie) | Fides platform admins |
| **Customer auth (new)** | `/[slug]/login`, `/[slug]/register`, `/[slug]/my-appointments`, `/[slug]/profile`, `/[slug]/notifications` | `requireCustomerAccess(slug)` (new shared helper in `src/lib/auth/customer.ts`) | Verified Supabase Auth user with an unarchived `customers` row for that `tenant_id` |

> **Important:** A user with an operational role (`owner`, `admin`, `receptionist`, `staff`) must **not** be silently promoted or demoted in `profiles.role` when visiting or signing into a storefront. Customer authorization is determined by `customers (tenant_id, profile_id)` + verified email, while operational guards (`resolveTenantAccess`, `assert_tenant_operator`, `requireAdminPortal`) continue to check `tenant_memberships` / `profiles.role`.

## Cross-cutting requirements

### Architecture & layering

- Follow the target feature-module layout under `src/features/customer-auth/`:
  - `schema.ts`: Zod DTOs (`customerLoginSchema`, `customerRegisterSchema`, `customerForgotPasswordSchema`, `customerResetPasswordSchema`, `customerResendVerificationSchema`) and `safeCustomerRedirect(slug, raw)`. Never imports server-only code.
  - `service.ts`: Business rules (tenant check, role/customer verification, walk-in reconciliation orchestration, invite superseding, error mapping). Never imports `next/*` (`headers`, `cookies`, `redirect`, `revalidatePath`).
  - `queries.ts`: Server-only (`import "server-only"`) Supabase queries and RPC calls using generated `Database` types. The **only** file in the feature that calls Supabase.
  - `mappers.ts`: Typed row → view-model mappers (no `as X` casts on DB rows).
  - `components/`: Feature UI components (`customer-login-form.tsx`, `customer-register-form.tsx`, `customer-forgot-password-form.tsx`, `customer-reset-password-form.tsx`, `storefront-account-menu.tsx`).
  - `index.ts`: Public barrel surface.
- **Entry layer (**`src/app/actions/customer-auth.ts`**):** Thin `"use server"` actions that rate-limit (`limitByClient`), validate with Zod (`safeParse`), resolve `slug` on the server (never trust a client-supplied `tenantId`), call `customerAuthService`, handle `revalidatePath` / `redirect`, and return one discriminated-union `ActionResult<T>` (`{ ok: true; value: T; message?: string } | { ok: false; code: ErrorCode; error: string; fieldErrors?: Record<string, string> }`).
- **Next.js 16 conventions:**
  - `src/proxy.ts` (Next.js 16 rename of `middleware.ts`) handles session refresh and **optimistic** redirects only; full session + tenant + customer verification runs in Server Components (`requireCustomerAccess`), Server Actions, and Postgres RLS/RPCs.
  - Forms use React 19 `useActionState` with Server Actions, progressive pending states (`disabled={pending}`, `aria-busy={pending}`), and route-segment `loading.tsx` + `error.tsx`.
- **Strict TypeScript:** No `any`, `@ts-ignore`, `!`, or `as unknown as`; explicit return types on exported functions; `import type` for type imports; regenerate `src/types/database.types.ts` after migrations.

### Validation & password rules

- **Password policy (consistent with **`acceptCustomerInviteSchema`** in **`src/lib/validations/customers.ts:65-78`** and bcrypt limit in **`src/app/actions/staff-invitations.ts:202`**):**
  - Minimum 8 characters, maximum 72 UTF-8 bytes.
  - At least 1 uppercase letter (`[A-Z]`), 1 lowercase letter (`[a-z]`), and 1 number (`[0-9]`).
  - Confirm password must match on registration and password reset.
- **Email:** trimmed, lowercased, valid RFC-like email (`z.string().trim().toLowerCase().email().max(254)`).
- **Registration fields:** `fullName` (2–120 chars, required), `email` (required), `phone` (optional or validated with `phoneProblem` / `normalizePhone` from `src/lib/registration/schema.ts:31-51` — recommend optional on initial sign-up or Philippine mobile format when provided; see §12 Q4), `password`, `confirmPassword`, `acceptTerms` (boolean literal `true`, Privacy Policy / Terms consent per Philippine Data Privacy Act).

### Security, rate limiting & tenant isolation

- **Rate limiting (**`limitByClient`** in **`src/lib/rate-limit.ts`**):**
  - Customer login: 10 attempts / 15 min per IP + email (`scope: "customer-login"`).
  - Customer registration: 5 attempts / 15 min per IP + email (`scope: "customer-register"`), plus 10 / 15 min per IP (`scope: "customer-register-ip"`).
  - Resend verification email: 3 attempts / 15 min per IP + email (`scope: "customer-verify-resend"`), plus 60s client/server cooldown.
  - Forgot password: 3 attempts / 15 min per IP + email + 8 / 15 min per IP (`scope: "customer-reset-send"`).
  - Reset password submit: 10 attempts / 15 min per IP (`scope: "customer-reset-complete"`).
  - Invite preview & accept (`/invite/customer/[token]`): 10 attempts / 15 min per IP (`scope: "customer-invite-accept"`).
- **No user enumeration:**
  - Login always returns `"Invalid email or password."` for unknown email, wrong password, or an account that has no customer record for this tenant (unless the user's email is specifically unconfirmed on *their* valid credentials — handle carefully so unverified-email prompt only appears when password actually matches Supabase Auth).
  - Forgot password always returns the same success confirmation message regardless of whether the email exists.
  - Registration on an already-registered email for the same tenant should not leak PII; either show a neutral "Check your email" state (and send a "Sign-in attempt / already registered" notice) or guide the user to sign in if they already have an account (confirm final UX copy in `CPG-TBD-1`).
- **No personal data in URLs or logs:**
  - Never put customer email, phone, tokens, or raw errors in URL query strings (use opaque message keys such as `?message=verified` or `?message=password_updated`, not free-form PII).
  - Mask emails in mail logs (reusing `src/lib/mail/mailer.ts` conventions) and never log passwords or reset tokens.
- **Open-redirect prevention:**
  - Implement `safeCustomerRedirect(slug: string, raw: unknown): string` allowing **only** single-slash internal paths under `/${slug}` (e.g. `/${slug}`, `/${slug}/services`, `/${slug}/my-appointments`, `/${slug}/profile`, `/${slug}/notifications`, `/${slug}/book`), rejecting `//`, `\`, control chars, `/${slug}/dashboard*`, and any other tenant's slug.
- **Database as boundary:**
  - Every new table or modified RLS policy ships in the same forward-only migration under `supabase/migrations/`.
  - Every new `SECURITY DEFINER` RPC sets `SET search_path = ''`, explicitly validates `auth.uid()` / service role, and executes `REVOKE ALL ... FROM PUBLIC, anon`.
  - Never expose `customer_notes` to customers (operational staff only).

### Walk-in record reconciliation & invite interplay

- **Safe linking trigger:** Only reconcile an existing walk-in `customers` row (`tenant_id = T AND profile_id IS NULL AND archived_at IS NULL AND lower(email) = lower(user.email)`) **after** the user's email is verified (`email_confirmed_at IS NOT NULL`). Never link on unverified sign-up, otherwise an attacker could register a walk-in's email before verifying and hijack their visit history.
- **Reconciliation rules (atomic inside a guarded RPC):**
  1. If a `customers` row already exists for `(tenant_id, profile_id = user.id)`: return it (idempotent; block if `archived_at IS NOT NULL`).
  2. Else look for unlinked walk-in rows for `(tenant_id, lower(email) = lower(user.email), profile_id IS NULL, archived_at IS NULL)`.
    - If **1** match: set `profile_id = user.id`, preserve existing visit history (`appointments`, `payments`, `customer_notes`), backfill blank `full_name`/`phone` if missing, and mark any `pending` `customer_invitations` for that `customer_id` as `superseded`.
    - If **multiple** unlinked walk-in rows exist with the same email in that tenant (possible because `customers` has no unique constraint on `(tenant_id, lower(email))`): link the most recently updated row, reassign `appointments.customer_id` (and `customer_notes.customer_id`, `waitlist_entries.customer_id`, `payments`) or archive duplicates safely in the same transaction so visit history is preserved without violating `customers_tenant_profile_key`.
    - If **0** matches: insert a new `customers` row for `(tenant_id, profile_id = user.id, full_name, email, phone)`.
- **Existing invite activation (**`/invite/customer/[token]`**) hardening:**
  - Keep `/invite/customer/[token]` for walk-in customers invited by staff.
  - Fix the existing account-overwrite flaw in `src/app/actions/customers.ts:1236-1273`: if `auth.users` already has that email, **do not** silently overwrite their password or clobber `profiles.role = "customer"`. Instead, mirror the `accessStaffWorkspaceAction` pattern (`src/app/actions/staff-invitations.ts:210-228`): prompt the user to **Sign in with their existing password** to verify ownership and link their walk-in record for this tenant.
  - After activation succeeds, show a primary CTA to sign in (`/[slug]/login`) or auto-sign-in and route to `/[slug]/my-appointments` (or `/[slug]` before Phase 2).

### UI reuse, responsive (390px) & accessibility

- Reuse `buttonClasses` / `Button` (`src/components/ui/button.tsx`), `inputClasses` (`src/components/ui/input.tsx`), `PasswordInput` (`src/components/ui`), `Modal` (`src/components/ui/modal.tsx`), `Icon` (Solar set, `src/components/admin/icon.tsx`), `MobileMenu` (`src/components/landing/mobile-menu.tsx`), and `AuthCard` / `AuthField` / `AuthPasswordField` / `AuthSubmit` / `AuthBanner` / `AuthTextLink` / `AuthFootnote` (`src/components/auth/auth-ui.tsx`).
- Use tokens from `src/app/globals.css` (`powder`, `burnt`, `burnt-dark`, `on-burnt`, `ink`, `muted`, `subtle`, `line`, `hairline`, `danger`, `danger-bg`, `success`, `warn-bg`, `info-bg`) — zero hardcoded hex colours, zero inline SVGs, zero hand-rolled modal backdrops.
- Inherit tenant CSS variables (`--color-powder`, `--color-sky`, `--color-burnt`, `--color-burnt-dark`, `--color-on-burnt`, `--font-display`, `--font-sans`) from `src/app/(site)/[slug]/layout.tsx` so contrast stays WCAG AA (4.5:1) via `readableForeground`.
- **390px mobile checklist:** zero horizontal scroll (`overflow-x-hidden` not used to mask broken layouts), `min-w-0` on flex children, labels wrap cleanly, minimum `12px` (`text-xs`) text, tap targets ≥ `40px` (`h-10`/`h-12` inputs and buttons).
- **Accessibility:** visible `<label>` on every field, `autoComplete` (`name`, `email`, `tel`, `current-password`, `new-password`), `aria-invalid` + `aria-describedby` for inline errors, `role="alert"` / `aria-live="polite"` banners, visible focus rings (`focus-visible:ring-2`), Escape + focus trap in modals/menus, `prefers-reduced-motion` respected.

## What already exists — don't rebuild

| Capability | Existing file(s) | How to reuse |
| --- | --- | --- |
| Customer invite activation | `src/app/invite/customer/[token]/page.tsx`, `src/components/merchant/customers/customer-invite-accept-form.tsx`, `src/app/actions/customers.ts:970-1306` | Keep the invite lifecycle; harden existing-email handling, add rate limiting, and link post-activation CTA to `/[slug]/login` (or `/[slug]/my-appointments`). |
| Customer schema & self RLS | `supabase/migrations/20261111082032_customers.sql`, `supabase/migrations/20261121081131_customer_registry_invites.sql` | Reuse `customers.profile_id`, `UNIQUE (tenant_id, profile_id)`, `app_role = 'customer'`, `customers_self_select`, and `customers_self_update` (tighten `archived_at` column update). |
| Supabase Auth + SSR session refresh | `src/proxy.ts`, `src/lib/supabase/middleware.ts`, `src/lib/supabase/server.ts`, `src/lib/supabase/admin.ts` | Reuse the canonical SSR client and cookie refresh; extend `middleware.ts` only for customer protected path prefixes. |
| Auth UI primitives | `src/components/auth/auth-ui.tsx`, `src/components/ui/button.tsx`, `src/components/ui/input.tsx`, `src/components/ui/modal.tsx`, `src/components/admin/icon.tsx` | Build all customer auth forms on top of `AuthCard`, `AuthField`, `AuthPasswordField`, `AuthSubmit`, `AuthBanner`, `AuthTextLink`, `AuthFootnote`. |
| Auth error mapping & rate limiter | `src/lib/auth/error-handler.ts`, `src/lib/rate-limit.ts` | Extend `AUTH_ERROR_MESSAGES` / `mapAuthError()` with customer-safe messages; call `limitByClient()` on every public auth action. |
| Storefront theming & mobile nav | `src/app/(site)/[slug]/layout.tsx`, `src/components/storefront/storefront-header.tsx`, `src/components/landing/mobile-menu.tsx` | Render all `/[slug]/*` auth pages inside `TenantLayout` for automatic tenant branding; extend `StorefrontHeader` and `MobileMenu` props rather than building a second header/drawer. |
| Password & phone validation | `src/lib/validations/customers.ts:65-78`, `src/lib/registration/schema.ts:31-51` | Align password regex rules with `acceptCustomerInviteSchema` and reuse `phoneProblem` / `normalizePhone` for optional PH mobile validation. |
| Merchant email theming | `src/lib/mail/emails.ts:68-120`, `src/lib/mail/mailer.ts` | Reuse tenant-branded SMTP email styling if custom verification/reset emails are dispatched via `sendMail`. |

## Open questions

1. **Per-tenant customer accounts vs global customer identity?**
  - **Recommendation:** Per-tenant customer records (`customers (tenant_id, profile_id)`) over one underlying Supabase Auth user, strictly enforced per tenant at the guard and RLS layers (§2.1). A customer who books at Bella Vita and later visits Salon B does **not** automatically share profile/visit data or appear in Salon B's customer registry until they sign up / link at Salon B. Confirm whether returning users signing up at a second Fides business with an existing Fides email should be prompted to sign in with their existing password to link to the new business.
2. **Self-registration enabled vs invite-only registration?**
  - **Recommendation:** Enable self-registration at `/[slug]/register` **and** keep walk-in invite activation at `/invite/customer/[token]`. Confirm if tenants should later get a `tenant_settings` toggle to restrict registration to invite-only (defer toggle to a future setting if not needed at launch).
3. **Password reset mechanism — Supabase Auth recovery links vs existing 4-char email code (**`password_reset_codes`**)?**
  - **Recommendation:** Use Supabase Auth recovery links (`resetPasswordForEmail` → `/auth/callback?type=recovery&tenant=[slug]` → `/[slug]/reset-password`) because Supabase manages token signing, expiry, and session revocation out of the box without extending `password_reset_codes` (`src/lib/auth/password-reset.ts:41-49`, which is currently coupled to `account_applications`). Alternative: generalize `password_reset_codes` to look up `profiles` + `customers` so customers get the same 4-char code modal UX as owners.
4. **Phone number on customer registration — required or optional?**
  - **Recommendation:** Optional at sign-up (collect `fullName`, `email`, `password` to minimize booking friction; prompt for phone in booking review or `/[slug]/profile`), or required if merchants rely on phone lookup to match walk-ins. If collected, validate with `phoneProblem` / `normalizePhone`.
5. **Post-activation behaviour on **`/invite/customer/[token]`**:**
  - **Recommendation:** Auto-sign-in the customer after setting their password (since they just proved email ownership via the single-use invite token) and redirect straight to `/[slug]/my-appointments` (or `/[slug]` until Phase 2), with a fallback CTA to `/[slug]/login` if sign-in fails.
6. **Merchant operator viewing their own public storefront (**`/[slug]`**):**
  - **Recommendation:** Treat an operator without a `customers` row as a guest in `StorefrontHeader` (show `Sign in`, zero errors), optionally adding a small "Dashboard" link when the signed-in user is an active member of `slug`.
7. **Post-login default destination before Phase 2 (**`CPG-TBD-5`**) ships:**
  - **Recommendation:** Default to `/${slug}` (with `?message=signed_in` or header menu visibly active) when Phase 1 lands before `CPG-TBD-5`, then flip the default to `/${slug}/my-appointments` in `CPG-TBD-5`.
8. **Guest booking vs login-required booking:**
  - Service browsing is public while online booking is intended for authenticated customers, even though `appointments.customer_id` is nullable for walk-ins/guests. Confirm with the booking-flow epic whether `/[slug]/book` redirects guests to `/[slug]/login?redirect=/[slug]/book` before final submission.

---

## CPG-211 — Approved Design

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Assignee:** Unassigned · **Reporter:** Kem Philip S. David
- **Parent:** CPG-210 ([PROV-WEB]  Customer Authentication, Registration & Account Access)
- **Dates:** Due — · Created 2026-11-26 · Updated 2026-11-27
- **Original URL:** https://peteros.atlassian.net/browse/CPG-211

Design the tenant-branded customer authentication flow, storefront header account entry points, and Phase 2 customer account screens (My Appointments, Profile, Notifications) for both desktop (`1440px`) and mobile (`390px`), inheriting the tenant's brand tokens (`brand_color`, `secondary_color`, `accent_color`, `typography`).

### Required Figma frames

| Surface | Frames (Desktop-1440 / Mobile-390) | Required states |
| --- | --- | --- |
| Customer Sign-in | `Site / Auth / Sign In` | default, focused, field errors, submitting, invalid credentials, unverified email (with resend CTA), rate-limited, password-updated info banner, suspended/unavailable business, success redirect |
| Customer Registration | `Site / Auth / Register` | default, password strength hints, field errors, terms unchecked error, submitting, rate-limited, "Check your email to verify" confirmation (with resend + cooldown), walk-in record linked notice |
| Forgot & Reset Password | `Site / Auth / Forgot Password`, `Site / Auth / Reset Password` | default, field error, submitting, rate-limited, generic "Check your email" sent state, expired/invalid reset link state, password-updated confirmation |
| Invite Activation Update | `Site / Auth / Invite Accept` | existing states + "Existing account detected — Sign in to link" state + post-activation "Sign in / View My Appointments" CTA |
| Storefront Header & Mobile Menu | `Site / Nav / Signed Out`, `Site / Nav / Signed In (Customer)`, `Site / Nav / Signed In (Operator)` | desktop 88px header (Sign in link vs customer avatar/account dropdown), mobile 64px header + `MobileMenu` account section, no overflow at 390px |
| Phase 2 Account Screens | `Site / My Appointments`, `Site / Profile`, `Site / Notifications` | loading skeletons, empty states, upcoming/past tabs, cancel/reschedule modals (incl. policy-blocked state), contact save success/error, unread/read notification rows |

### Acceptance criteria

 All desktop (
`1440px`
) and mobile (
`390px`
) frames above are signed off in Figma.
 Designs use existing 
`globals.css`
 tokens and tenant CSS variables (
`--color-powder`
, 
`--color-burnt`
, 
`--color-on-burnt`
) with WCAG AA contrast annotations.
 Every loading, empty, validation, error, rate-limited, and success state is explicitly specified.
 Storefront header accommodates both signed-out ("Sign in") and signed-in (Account menu) states without crowding 
`Contact Us`
 and 
`Book Now`
 on tablet/desktop or overflowing at 
`390px`
.
 Handoff notes map each screen to shared primitives (
`AuthCard`
, 
`AuthField`
, 
`AuthPasswordField`
, 
`Modal`
, 
`MobileMenu`
, 
`Icon`
).

---

## CPG-212 — Frontend

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Parent:** CPG-210 ([PROV-WEB]  Customer Authentication, Registration & Account Access)
- **Linked GitHub PRs:** [#45 (CLOSED)](https://github.com/kemdav/Fides/pull/45), [#46 (MERGED)](https://github.com/kemdav/Fides/pull/46)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-212

Build the tenant-branded customer authentication pages under `src/app/(site)/[slug]/` and wire them to the `customer-auth` server actions, covering every loading, validation, error, rate-limited, and success state at desktop and `390px` mobile widths.

### New & updated routes and components

| Path | Kind | Responsibility |
| --- | --- | --- |
| `src/app/(site)/[slug]/login/page.tsx` | Server page | Resolves active tenant (`notFound()` otherwise), redirects if already signed in as active customer of `slug`, maps opaque `?message=`/`?error=` keys (no raw PII in URL), sanitizes `?redirect=` via `safeCustomerRedirect`, renders `CustomerLoginForm`. `robots: { index: false, follow: false }`. |
| `src/app/(site)/[slug]/register/page.tsx` | Server page | Resolves active tenant, redirects if already signed in as active customer of `slug`, renders `CustomerRegisterForm`. `robots: { index: false, follow: false }`. |
| `src/app/(site)/[slug]/forgot-password/page.tsx` | Server page | Resolves active tenant, renders `CustomerForgotPasswordForm`. `robots: { index: false, follow: false }`. |
| `src/app/(site)/[slug]/reset-password/page.tsx` | Server page | Resolves active tenant, verifies active recovery session (else renders expired-link card with link to `/[slug]/forgot-password`), renders `CustomerResetPasswordForm`. `robots: { index: false, follow: false }`. |
| `src/app/(site)/[slug]/login/loading.tsx` (and sibling `loading.tsx` / `error.tsx` for auth segments) | Loading / error | Branded centered card skeletons and recoverable error boundaries with "Back to {businessName}" link. |
| `src/features/customer-auth/components/customer-auth-shell.tsx` | Client/Server wrapper | Shared tenant-branded auth layout (back-to-storefront link, tenant logo/name header, centered `AuthCard`, footer links) using `TenantLayout` CSS tokens. |
| `src/features/customer-auth/components/customer-login-form.tsx` | Client component | `useActionState(customerLoginAction)` form: email, `AuthPasswordField`, "Forgot password?" link (`/[slug]/forgot-password`), submit button, inline field errors, unverified-email banner with inline "Resend verification email" action + cooldown, link to `/[slug]/register`. |
| `src/features/customer-auth/components/customer-register-form.tsx` | Client component | `useActionState(customerRegisterAction)` form: full name, email, optional phone, password + live requirement checklist (8+ chars, upper, lower, number), confirm password, terms/privacy checkbox, submit button, "Check your email" success state with resend + cooldown, link to `/[slug]/login`. |
| `src/features/customer-auth/components/customer-forgot-password-form.tsx` | Client component | `useActionState(customerForgotPasswordAction)` form: email input, submit, neutral confirmation card, back-to-sign-in link. |
| `src/features/customer-auth/components/customer-reset-password-form.tsx` | Client component | `useActionState(customerResetPasswordAction)` form: new password + checklist, confirm password, submit, expired-link recovery state. |
| `src/components/merchant/customers/customer-invite-accept-form.tsx` *(update)* | Client component | Add "Sign in to {businessName}" primary CTA (`/[slug]/login`) on activation success, plus an "Already have an account? Sign in to link your visits" path when the email already exists in `auth.users`. |

### Acceptance criteria

 All four auth routes render inside 
`TenantLayout`
 with the tenant's logo/name, brand colors, and typography; non-existent/suspended tenants return 
`404`
.
 All inputs reuse 
`AuthField`
 / 
`AuthPasswordField`
 / 
`inputClasses`
 / 
`buttonClasses`
 / 
`Icon`
 and 
`globals.css`
 tokens (zero hex colors, zero inline SVG icons).
 Inline field errors, general error banners (
`role="alert"`
), rate-limit notices, submitting/pending disabled states, and verification/reset confirmation screens all match the approved Figma.
 Invite activation (
`/invite/customer/[token]`
) leads smoothly into 
`/[slug]/login`
 (or directly into the signed-in session) instead of dead-ending on the unauthenticated storefront.
 Keyboard navigation, visible focus rings, 
`autocomplete`
 attributes, 
`aria-invalid`
/
`aria-describedby`
, and 
`390px`
 viewport (zero horizontal overflow, ≥40px tap targets, ≥12px text) verified in browser on desktop and 
`390px`
.
 
`npm run typecheck`
 and 
`npm run lint`
 pass with 0 errors and 0 warnings.

---

## CPG-213 — Backend

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Parent:** CPG-210 ([PROV-WEB]  Customer Authentication, Registration & Account Access)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-213

Implement the secure database migration, RLS policies, shared customer route guard, feature module (`src/features/customer-auth/`), thin server actions, tenant-aware `/auth/callback` handling, proxy protection, and walk-in invite hardening.

### Database & migration changes

Create one forward-only migration (`supabase migration new customer_auth_rls_and_linking`):

1. **Harden **`public.handle_new_user()` (`supabase/migrations/20261003124122_baseline.sql:201-234`):
  - Never default unknown/public signups to `'owner'`. Set `resolved_role := coalesce((meta ->> 'role')::public.app_role, 'customer')` so only service-role flows that explicitly stamp `app_metadata.role = 'owner'` (e.g. `applications/service.ts`) create owner profiles. Verify owner/staff creation flows still pass `app_metadata.role` explicitly.
2. **Case-insensitive customer email index:**
  - `CREATE INDEX IF NOT EXISTS customers_tenant_lower_email_idx ON public.customers (tenant_id, lower(email)) WHERE email IS NOT NULL;`
3. **Restrict customer self-update on **`archived_at`**:**
  - Replace/tighten `customers_self_update` policy (or add a `BEFORE UPDATE` guard trigger) so a customer updating their own row via `profile_id = auth.uid()` cannot modify `archived_at`, `tenant_id`, or `profile_id`, and cannot read/update archived rows (`archived_at IS NULL` in `customers_self_select` / `customers_self_update`).
4. **Guarded walk-in reconciliation RPC (**`public.link_or_create_customer_for_tenant`**):**
  - `SECURITY DEFINER`, `SET search_path = ''`, `REVOKE ALL ... FROM PUBLIC, anon`, `GRANT EXECUTE ... TO authenticated, service_role`.
  - Parameters: `(p_tenant_id uuid, p_full_name text, p_phone text DEFAULT NULL)`.
  - Validates tenant is `status = 'active'`, caller is `auth.uid()` (not null) with `email_confirmed_at IS NOT NULL` in `auth.users`, and atomically:
    - Returns existing `(tenant_id, profile_id)` row (failing with `ACCOUNT_ARCHIVED` if `archived_at IS NOT NULL`);
    - Else reconciles unlinked walk-in row(s) matching `(tenant_id, lower(email), profile_id IS NULL, archived_at IS NULL)`, reassigning any duplicate guest rows' child records inside the same transaction, marking pending `customer_invitations` as `superseded`;
    - Else inserts a new `customers` row linked to `profile_id = auth.uid()`.
5. **Customer-self read RLS on appointment tables (prepares Phase 2 cleanly with DB-as-boundary):**
  - `appointments_customer_self_select` (`FOR SELECT TO authenticated`): allow when `EXISTS (SELECT 1 FROM public.customers c WHERE c.id = appointments.customer_id AND c.tenant_id = appointments.tenant_id AND c.profile_id = auth.uid() AND c.archived_at IS NULL)`.
  - `appointment_services_customer_self_select` (`FOR SELECT TO authenticated`): scoped via parent `appointments` belonging to `c.profile_id = auth.uid() AND c.archived_at IS NULL`.
  - `appointment_status_history_customer_self_select` (`FOR SELECT TO authenticated`): scoped via parent `appointments` belonging to `c.profile_id = auth.uid() AND c.archived_at IS NULL`.
  - `qr_passes_customer_self_select` (`FOR SELECT TO authenticated`): scoped via parent `appointments` belonging to `c.profile_id = auth.uid() AND c.archived_at IS NULL`.
  - Confirm `customer_notes` has **zero** customer policies (staff/owner/receptionist/admin only).
6. **Regenerate types:** Run `supabase gen types typescript --local > src/types/database.types.ts` so all new feature queries use strict generated types without `as unknown as`.

### New & updated backend files

| File | Responsibility |
| --- | --- |
| `src/lib/auth/customer.ts` *(new)* | Shared guard `getCustomerSessionForTenant(slug)` (nullable, for `StorefrontHeader`) and `requireCustomerAccess(slug)` (throws/returns `ActionResult` or redirects in pages). Never trusts a client `tenantId`; resolves `slug` → active `tenant`, verifies `supabase.auth.getUser()`, `email_confirmed_at`, and unarchived `customers` row for `(tenant.id, user.id)`. |
| `src/features/customer-auth/schema.ts` *(new)* | Zod DTOs: `customerLoginSchema`, `customerRegisterSchema`, `customerForgotPasswordSchema`, `customerResetPasswordSchema`, `customerResendVerificationSchema`, plus strict `safeCustomerRedirect(slug, raw)`. |
| `src/features/customer-auth/queries.ts` *(new)* | `import "server-only"`. All Supabase Auth + Postgres queries/RPC calls (`getActiveTenantBySlug`, `getCustomerByProfileAndTenant`, `linkOrCreateCustomerForTenant`, `supersedePendingCustomerInvites`). |
| `src/features/customer-auth/service.ts` *(new)* | Business rules: sign-in (with email verification & tenant-membership check), sign-up (server-side user creation with `app_metadata.role = "customer"` + verification email redirect to `/auth/callback?type=signup&tenant=[slug]`, handling existing auth user enrolling in a second tenant without leaking PII), resend verification, forgot password (`resetPasswordForEmail` with `redirectTo` to `/auth/callback?type=recovery&tenant=[slug]`), reset password, logout. |
| `src/features/customer-auth/mappers.ts` *(new)* | Maps DB rows to `CustomerSessionView` (`{ customerId, tenantId, tenantSlug, fullName, email, initials }`). |
| `src/features/customer-auth/index.ts` *(new)* | Barrel export for feature surface. |
| `src/app/actions/customer-auth.ts` *(new)* | Thin `"use server"` actions (`customerLoginAction`, `customerRegisterAction`, `customerResendVerificationAction`, `customerForgotPasswordAction`, `customerResetPasswordAction`, `customerLogoutAction`) using `limitByClient`, Zod `safeParse`, `customerAuthService`, `revalidatePath`, `redirect`, and `ActionResult<T>`. |
| `src/app/auth/callback/route.ts` *(update)* | Support `?tenant=<slug>` query param (validated against active tenant slug regex/DB lookup): route customer `type=recovery` → `/[slug]/reset-password`, customer `type=signup` → trigger walk-in linking (`link_or_create_customer_for_tenant`) and redirect to `/[slug]/login?message=verified` (or `/[slug]/my-appointments` if session established), and route callback errors to `/[slug]/login?error=...` instead of owner-only `/login`. |
| `src/lib/supabase/middleware.ts` *(update)* | Add optimistic protection for `/[slug]/my-appointments`, `/[slug]/profile`, and `/[slug]/notifications` (matching `^/([a-z0-9-]+)/(my-appointments |
| `src/app/actions/customers.ts` *(update)* | Harden `acceptCustomerInviteAction` (`lines 1147-1306`) + `previewCustomerInviteAction`: add `limitByClient`, stop overwriting passwords or clobbering `profiles.role` when an email already exists in `auth.users` (require sign-in confirmation to link), and support linking an existing customer account cleanly. |
| `src/lib/auth/error-handler.ts` *(update)* | Add customer-safe error constants (`CUSTOMER_NOT_FOUND_FOR_TENANT`, `ACCOUNT_ARCHIVED`, `INVALID_TENANT`, `VERIFICATION_SENT`) while keeping credential failures generic (`INVALID_CREDENTIALS`). |

### Acceptance criteria

 Migration applies cleanly on 
`supabase db reset`
; 
`src/types/database.types.ts`
 regenerated with zero 
`as unknown as`
 in new files.
 
`handle_new_user()`
 no longer defaults unlabelled signups to 
`'owner'`
; existing owner/staff/admin registration flows remain unaffected.
 New customer can register on 
`/[slug]/register`
, receives a verification email, verifies via 
`/auth/callback?type=signup&tenant=[slug]`
, and signs in at 
`/[slug]/login`
.
 Unverified customer is blocked from signing in and can resend the verification email (rate-limited).
 Existing walk-in customer (matching 
`tenant_id`
 + 
`lower(email)`
, 
`profile_id IS NULL`
) has their record and visit history automatically linked upon 
**verified**
 sign-up/first sign-in, and any pending 
`customer_invitations`
 are marked 
`superseded`
.
 Unverified sign-up with a walk-in's email does 
**not**
 link or expose the walk-in record.
 Forgot password + reset password work end-to-end for customers, enforce password rules, revoke the recovery session, and never enumerate registered emails.
 
`acceptCustomerInviteAction`
 is rate-limited and refuses to overwrite an existing auth user's password or operational 
`profiles.role`
.
 
`limitByClient`
 enforces rate limits on login, register, resend verification, forgot password, reset password, and invite acceptance.
 
**Cross-tenant & role negative tests pass**
 (automated unit + local Supabase RLS/integration tests):
Customer A (linked only to Tenant 1) attempting to sign in at 
`/tenant-2/login`
 is denied and signed out (cannot access Tenant 2).
Customer A calling 
`requireCustomerAccess("tenant-2")`
 or querying 
`customers`
, 
`appointments`
, 
`appointment_services`
, 
`appointment_status_history`
, or 
`qr_passes`
 for Tenant 2 returns 0 rows / 
`FORBIDDEN`
.
Customer A cannot read 
`customer_notes`
 even for their own 
`customer_id`
 (0 rows).
Customer A cannot update 
`archived_at`
, 
`tenant_id`
, or 
`profile_id`
 on their own 
`customers`
 row.
Customer A cannot access 
`/[slug]/dashboard`
, 
`/login`
, 
`/staff-access`
, 
`/admin`
, or call 
`assert_tenant_operator`
-guarded RPCs.
Tampering with 
`redirect`
 (
`//evil.com`
, 
`/tenant-2/my-appointments`
, 
`/tenant-1/dashboard`
) falls back to 
`/${slug}/my-appointments`
 (or 
`/${slug}`
).
 
`npm run typecheck`
, 
`npm run lint`
 (0 errors, 0 warnings), and 
`npm test`
 pass.

---

## CPG-214 — [Database] Reconcile & Update Production Supabase Schema and Migration History

- **Type:** Task · **Status:** Done · **Priority:** Medium
- **Assignee:** 12 STEM D- Duran, Excel · **Reporter:** Kem Philip S. David
- **Dates:** Due — · Created 2026-11-26 · Updated 2026-11-28
- **Original URL:** https://peteros.atlassian.net/browse/CPG-214

## 1. Problem & current state

Production Supabase (`kzeeiudtjgydkeygoeoj`) and the repository (`supabase/migrations/`) are out of sync in both **migration history** and **live schema**:

- The remote `supabase_migrations.schema_migrations` table records only three legacy sequential entries (`00000`, `00001`, `00002`).
- Local migrations were renamed to UTC timestamps (`YYYYMMDDHHMMSS_name.sql`) and expanded to **37 files** on `main` (`d90235b`). None of those 37 timestamps appear in remote `schema_migrations`.
- Roughly 41 public tables already exist on production (indicating several intermediate migrations were applied manually or before the timestamp rename), while newer columns and tables are missing.

**Why a plain **`supabase db push`** is unsafe today:** Because none of the 37 local timestamps exist in remote `schema_migrations`, `supabase db push` will attempt to execute **all 37 migrations from scratch** against a live database that already contains most tables. At least **5 migrations contain non-idempotent DDL** (`CREATE TABLE` without `IF NOT EXISTS`, `CREATE FUNCTION` without `OR REPLACE`, `DROP POLICY` without `IF EXISTS`, `CREATE TRIGGER` without `DROP TRIGGER IF EXISTS`), which will abort mid-run and risk leaving the schema partially updated or overwriting live policies.

### 1.1 Current-state evidence table

| Area | Local repository (`main` @ `d90235b`) | Production (`kzeeiudtjgydkeygoeoj`) | Risk / impact |
| --- | --- | --- | --- |
| `supabase_migrations.schema_migrations` | 37 timestamped files (`20261003124122_baseline.sql` … `20261126104421_progressive_registration_documents.sql`) | Only 3 legacy rows: `00000` (`fides_account_setup`), `00001` (`baseline`), `00002` (`tenant_branding`) | Plain `db push` tries to re-run all 37 migrations against existing objects. |
| `public.tenant_settings` columns | Full website + booking + VAT columns (`headline`, `supporting_message`, `cover_photo_url`, `show_featured_services`, `show_contact_details`, `business_category`, `instagram`, `street_address`, `city_province`, `postal_code`, `hours_*`, `show_opening_hours`, `page_title`, `meta_description`, `social_*`, `vat_rate_percent`, etc.) | Missing website-settings columns (`headline`, `supporting_message`, `cover_photo_url`, `show_featured_services`, `show_contact_details`, `business_category`, `instagram`, `street_address`, `city_province`, `postal_code`, `hours_*`, `show_opening_hours`, `page_title`, `meta_description`, `social_*`) | Storefront and Website Settings queries fail or fall back to empty defaults in production. |
| Later domain tables | Includes `customer_invitations`, `staff_email_change_requests`, `staff_invitations`, `tenant_billing_profiles`, `subscription_invoices`, `subscription_payment_submissions`, `registration_email_codes` | Confirmed missing `customer_invitations`; ~41 public tables visible via API (exact diff unverified until inventory SQL runs) | Customer invites, staff roster/email change, subscriptions, and progressive registration break in production. |
| Non-idempotent local migrations | 5 files fail if re-run over existing objects: `20261122144000`, `20261122144100`, `20261122144200` (9 unguarded `DROP POLICY`), `20261123094709`, `20261124142503` | Unknown whether any of these objects exist yet | Re-running an already-present non-idempotent migration errors out and halts push. |
| Supabase CLI & `supabase/config.toml` | Committed `supabase/config.toml:80` uses `[local_smtp]` (requires CLI `>= 2.108.0`); local working copy uses `[inbucket]` | Operator machine has Supabase CLI `v2.26.9` (`invalid keys: local_smtp` if unmodified) | `supabase link` / `migration list` / `db push` fail to parse `config.toml` until CLI version and config match. |
| Environment targeting | `.env.local` points at local Supabase (`127.0.0.1:54321` / `55421`); `[db.seed] enabled = true` in `supabase/config.toml:55-60` | `db push` targets `--linked` remote project regardless of `.env.local`; Vercel/hosting holds separate cloud env vars | Operator confusion on target DB, or catastrophic seed execution if `--include-seed` / `db reset` is ever passed. |

> **Count note:** `supabase/migrations/` contains **37** `.sql` files on `main` at `d90235b` (not 38). Re-check `ls supabase/migrations` before execution in case newer migrations merged since.

---

## 2. Goal & scope

- **Goal:** Bring production (`kzeeiudtjgydkeygoeoj`) to full schema, RLS, function, and migration-history parity with `main` with **zero data loss** and minimal downtime.
- **In scope:**
  1. Verified production backup (schema + data + dashboard backup/PITR confirmation).
  2. Read-only inventory of live production objects vs all 37 repository migrations.
  3. Reconciling `supabase_migrations.schema_migrations` (`reverted` for legacy `00000`/`00001`/`00002`; `applied` **only** for local versions verified as already present).
  4. Applying all remaining missing migrations via `supabase db push --linked` after `--dry-run` review.
  5. Post-update verification, type sync check, and production smoke tests.
- **Out of scope:** Modifying any existing migration file (migrations are strictly forward-only), seeding demo data into production, or writing down-migrations.

---

## 3. Pre-flight checklist

Complete every item before touching the linked remote project:

- **Confirm target project & access:**
  - Verify project ref is `kzeeiudtjgydkeygoeoj` in the Supabase Dashboard URL (`https://supabase.com/dashboard/project/kzeeiudtjgydkeygoeoj`).
  - Confirm operator has Dashboard SQL Editor access, Supabase CLI auth (`supabase login`), and the **database password from the dashboard / team secret store** (never paste passwords or service-role keys into tickets, shell history, or git).
  - Confirm `.env.local` is not relied upon by CLI commands (`db push` / `db dump` / `migration repair` use `--linked` or `--db-url`, independent of `.env.local`).
- **Align Supabase CLI version and **`supabase/config.toml`**:**
  - Check installed version: `supabase --version` (currently `2.26.9`).
  - Choose **one** consistent path for whoever executes the runbook:
    - **Option A (Recommended):** Upgrade Supabase CLI to `>= 2.108.0` so committed `[local_smtp]` in `supabase/config.toml:80` parses cleanly with a clean git tree.
    - **Option B (Temporary fallback on CLI **`v2.26.9`**):** Keep `[inbucket]` in local `supabase/config.toml:80` during execution (do not commit the downgrade unless the team standardizes on v2.26.x).
  - Confirm `supabase --version` succeeds and `supabase db push --help` runs without a `config.toml` parse error.
- **Take and verify backups (mandatory gate):**
  - Check Supabase Dashboard → **Database → Backups**: confirm the latest daily backup timestamp and whether **Point-in-Time Recovery (PITR)** is enabled on the current plan.
  - Take a local logical backup of **both schema and data** (in CLI `v2.26.9`, `supabase db dump` dumps schema only by default — you must run `--data-only` as well):
    ```
# store outside the git repo (never commit dumps)
supabase db dump --linked -f ../prod-schema-YYYYMMDD-HHMM.sql
supabase db dump --linked --data-only -f ../prod-data-YYYYMMDD-HHMM.sql
supabase db dump --linked --role-only -f ../prod-roles-YYYYMMDD-HHMM.sql

```
  - Verify all dump files are non-empty and contain expected `public.*` DDL and `INSERT`/`COPY` rows (`wc -l` / `head` / `tail`).
- **Freeze deploys & schedule window:**
  - Pause production app deployments (Vercel / host) so new code does not deploy before the schema is ready.
  - Announce a 30–60 min maintenance window to the team (and users if write traffic is active).
  - Confirm git working tree is on the target release commit on `main` (`git rev-parse HEAD`).
- **Staging rehearsal (if available):**
  - If a staging Supabase project exists, rehearse §4–§7 on staging first (see §10 Open Question #1).

---

## 4. Drift inventory (read-only)

Run the following read-only queries in the **Supabase Dashboard SQL Editor** on project `kzeeiudtjgydkeygoeoj` and save the outputs before running any `migration repair` or `db push` command.

### 4.1 Inventory SQL (copy-paste verbatim)

```sql
-- 1. Current remote migration history
select version, name, array_length(statements, 1) as statement_count
from supabase_migrations.schema_migrations
order by version;

-- 2. All public tables
select table_name
from information_schema.tables
where table_schema = 'public'
  and table_type = 'BASE TABLE'
order by table_name;

-- 3. All public functions / RPCs (with argument signatures)
select
  p.proname as function_name,
  pg_get_function_identity_arguments(p.oid) as args,
  p.prosecdef as security_definer
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
order by p.proname, args;

-- 4. All RLS policies (public + storage) and RLS enablement on public tables
select schemaname, tablename, policyname, cmd, roles
from pg_policies
where schemaname in ('public', 'storage')
order by schemaname, tablename, policyname;

select relname as table_name, relrowsecurity as rls_enabled
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind = 'r'
order by relname;

-- 5. Exact columns on public.tenant_settings (known drift hotspot)
select column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public'
  and table_name = 'tenant_settings'
order by ordinal_position;

-- 6. Supporting checks: enums, key columns on altered tables, and storage buckets
select t.typname as enum_name, e.enumlabel as value
from pg_type t
join pg_enum e on e.enumtypid = t.oid
join pg_namespace n on n.oid = t.typnamespace
where n.nspname = 'public'
order by t.typname, e.enumsortorder;

select table_name, column_name, data_type, is_nullable
from information_schema.columns
where table_schema = 'public'
  and table_name in (
    'tenants', 'customers', 'appointments', 'payments',
    'services', 'packages', 'service_addons', 'staff_members',
    'subscriptions', 'application_businesses', 'account_applications'
  )
order by table_name, ordinal_position;

select id, public, file_size_limit, allowed_mime_types
from storage.buckets
order by id;

```

### 4.2 Inventory results template (fill in before §6)

| Check | Remote result (fill during `OPS-TBD-2`) | Notes / anomalies |
| --- | --- | --- |
| `schema_migrations` rows | `00000` (`fides_account_setup`), `00001` (`baseline`), `00002` (`tenant_branding`) | Confirm exact `version` strings (e.g., `00000` vs `0`) |
| Public table count | *(paste count & missing table names)* | Expected 37+ base tables after full parity |
| `tenant_settings` column count | *(paste count & missing columns)* | Known missing: `headline`, `supporting_message`, `cover_photo_url`, `hours_*`, `social_*`, etc. |
| Missing RPCs / functions | *(list missing functions from Query #3)* | Check `assert_tenant_operator`, `reschedule_appointment`, `missing_required_documents`, `ensure_tenant_subscription_workspace` |
| Storage buckets | *(list bucket IDs & *`file_size_limit`*)* | Expected: `business-logos`, `application-documents` (50 MiB), `tenant-assets`, `subscription-receipts` |
| Tables with `rls_enabled = false` | *(must be empty)* | Flag immediately if any public table has RLS disabled |

---

## 5. Migration mapping table (all 37 local migrations)

> **Golden rule:** Never mark a migration `applied` via `migration repair` unless the §4 inventory proves **every** table, column, enum value, function, trigger, bucket, and policy in that file already exists on production. When in doubt, leave it un-repaired and let `db push --dry-run` / manual SQL review handle it.

### 5.1 Legacy remote rows to revert in history

| Remote `version` | Remote `name` | Local equivalent(s) | Action |
| --- | --- | --- | --- |
| `00000` | `fides_account_setup` | Merged into `20261003124122_baseline.sql` (lines 398–534: `account_applications`, `subscription_plans`, `application_identities`, `application_businesses`, `admin_activity_log`, `business-logos` bucket) | `migration repair --status reverted 00000` (after verifying objects & marking `20261003124122` applied) |
| `00001` | `baseline` | `20261003124122_baseline.sql` (lines 1–397) | `migration repair --status reverted 00001` |
| `00002` | `tenant_branding` | `20261111081632_tenant_branding.sql` | `migration repair --status reverted 00002` (after verifying objects & marking `20261111081632` applied) |

### 5.2 Local migrations (`supabase/migrations/`, 37 files)

| # | Version | File | Key objects created / altered | Idempotent? | Preliminary status (confirm via §4) |
| --- | --- | --- | --- | --- | --- |
| 1 | `20261003124122` | `baseline.sql` | Tables: `tenants`, `profiles`, `tenant_memberships`, `subscription_plans`, `account_applications`, `application_identities`, `application_businesses`, `admin_activity_log`; enums `app_role`, `tenant_status`, `application_status`; 5 helper/trigger funcs; bucket `business-logos` | Yes | **Likely present** (maps to `00000`+`00001`) → verify & **repair as applied** |
| 2 | `20261111081532` | `tenant_membership_policy.sql` | Updates `get_my_tenant_id`, `is_platform_admin`, `tenant_memberships` policy | Yes | **Verify via §4** → repair if matching, else **apply** |
| 3 | `20261111081632` | `tenant_branding.sql` | Table `tenant_settings` (base columns); alters `tenants` branding columns; 8 policies | Yes | **Likely present** (maps to `00002`) → verify & **repair as applied** |
| 4 | `20261111081732` | `catalog.sql` | Tables: `service_categories`, `services`, `service_addons`, `service_addon_links`, `packages`, `package_items`; func `match_services`; 18 policies | Yes | **Verify via §4** (likely present in ~41 tables) → repair if full match, else **apply** |
| 5 | `20261111081832` | `staff_availability.sql` | Tables: `staff_members`, `staff_service_skills`, `business_hours`, `shifts`, `breaks`, `leaves`, `business_closures`, `resources`, `service_resources`, `resource_allocations`; enums `commission_type`, `resource_type`; 20 policies | Yes | **Verify via §4** → repair if full match, else **apply** |
| 6 | `20261111081932` | `appointments.sql` | Tables: `appointments`, `appointment_services`, `appointment_status_history`, `qr_passes`, `notifications`; enums `appointment_status`, `booking_source`, `notification_channel`; trigger `log_appointment_status_change` | Yes | **Verify via §4** → repair if full match, else **apply** |
| 7 | `20261111082032` | `customers.sql` | Tables: `customers`, `customer_notes`, `reviews`; enum `review_status`; FK `appointments.customer_id`; 8 policies | Yes | **Verify via §4** → repair if full match, else **apply** |
| 8 | `20261111082132` | `walkins.sql` | Table `waitlist_entries`; enum `waitlist_status`; funcs `enforce_waitlist_status_transition`, `set_waitlist_notified_at`; alters `appointments` | Yes | **Verify via §4** → repair if full match, else **apply** |
| 9 | `20261111082232` | `payments.sql` | Table `payments`; enums `payment_method`, `payment_status`; 4 policies | Yes | **Verify via §4** → repair if full match, else **apply** |
| 10 | `20261111082332` | `settings.sql` | Alters `tenant_settings` (booking rule columns) | Yes | **Verify via §4** → repair if columns present, else **apply** |
| 11 | `20261111082432` | `admin.sql` | Tables: `verification_documents`, `subscription_tiers`, `tier_features`, `subscriptions`; enums `verification_status`, `subscription_status`; 8 policies | Yes | **Verify via §4** → repair if full match, else **apply** |
| 12 | `20261111082532` | `integrity_hardening.sql` | Constraints/indexes on `appointments`, `tenant_settings`, `tier_features`, `subscriptions`; 1 policy | Yes | **Verify via §4** → repair if constraints exist, else **apply** |
| 13 | `20261114103623` | `application_documents.sql` | Tables `document_types`, `application_documents`; func `missing_required_documents`; bucket `application-documents`; 3 policies | Yes | **Verify via §4** → repair if full match, else **apply** |
| 14 | `20261114103723` | `website_settings.sql` | Alters `tenant_settings` (`headline`, `supporting_message`, `cover_photo_url`, `show_*`, `business_category`, `instagram`, `street_address`, `city_province`, `postal_code`, `hours_*`, `page_title`, `meta_description`, `social_*`, `draft_settings`, `is_published`, `published_at`); bucket `tenant-assets`; 7 policies | Yes | **Confirmed missing** (known drift) → **APPLY** |
| 15 | `20261114103823` | `password_reset_codes.sql` | Table `password_reset_codes` (RLS on, service-role only) | Yes | **Verify via §4** → repair if present, else **apply** |
| 16 | `20261114103923` | `inquiries.sql` | Table `inquiries`; 3 policies | Yes | **Verify via §4** → repair if present, else **apply** |
| 17 | `20261114104023` | `rejected_accounts.sql` | Table `rejected_accounts`; alters `account_applications` | Yes | **Verify via §4** → repair if present, else **apply** |
| 18 | `20261114174208` | `document_upload_limit.sql` | Raises `application-documents` bucket limit to 50 MiB, drops old size constraints | Yes | **Verify via §4** → repair if 50 MiB, else **apply** |
| 19 | `20261114174308` | `merchant_overview.sql` | Func `get_merchant_overview_metrics` | Yes | **Verify via §4** → repair if func exists, else **apply** |
| 20 | `20261120055530` | `walkin_waitlist_rpcs.sql` | Funcs `create_walkin_appointment_safe`, `convert_waitlist_entry_to_appointment` | Yes | **Verify via §4** → likely **apply** (superseded/hardened by #30) |
| 21 | `20261121053226` | `booking_settings.sql` | Alters `tenant_settings` (booking settings extensions) | Yes | **Verify via §4** → likely **apply** |
| 22 | `20261121081131` | `customer_registry_invites.sql` | Adds `'customer'` to `app_role`; `customers.archived_at`; enum `customer_invite_status`; table `customer_invitations`; 1 policy | Yes | **Confirmed missing** (known drift) → **APPLY** |
| 23 | `20261121141018` | `manage_staff_profile.sql` | Alters `staff_members`; funcs `manage_staff_profile`, `protect_last_active_staff_owner` | Yes | **Verify via §4** → likely **apply** |
| 24 | `20261122141500` | `service_management.sql` | Alters `services`, `packages`, `service_addons`; 3 policies | Yes | **Verify via §4** → likely **apply** |
| 25 | `20261122143900` | `security_hardening.sql` | Revokes `anon` on walk-in RPCs + `handle_new_user`; tightens `inquiries_insert_public` | Yes | **Verify via §4** → **APPLY** (security) |
| 26 | `20261122144000` | `sync_verified_profile_email.sql` | Trigger `sync_verified_profile_email`; tables `staff_email_change_cooldowns`, `staff_email_change_requests`; func `reserve_staff_email_change` | **No** (`CREATE TABLE staff_email_change_requests`) | **Verify via §4** → **APPLY** if table absent; repair only if verified complete |
| 27 | `20261122144100` | `staff_roster_data.sql` | Table `staff_invitations`; funcs `get_staff_commission_totals`, `reserve_staff_invitation`, `accept_staff_invitation`, `renew_staff_invitation` | **No** (`CREATE TABLE` + 3× `CREATE FUNCTION`) | **Verify via §4** → **APPLY** if absent; repair only if verified complete |
| 28 | `20261122144200` | `staff_workspace_access.sql` | Funcs `is_assigned_service_staff`, `require_walkin_workspace_operator`; 12 policies (incl. 9× unguarded `DROP POLICY`); trigger `require_walkin_workspace_operator` | **No** (unguarded `DROP POLICY`, `CREATE FUNCTION`, `CREATE POLICY`, `CREATE TRIGGER`) | **Verify via §4** → **APPLY** (requires #6/#7/#9 policies present first!) |
| 29 | `20261123094709` | `reschedule_appointment.sql` | Func `reschedule_appointment` | **No** (`CREATE FUNCTION` without `OR REPLACE`) | **Verify via §4** → **APPLY** if absent |
| 30 | `20261123094809` | `rpc_tenant_guard.sql` | Func `assert_tenant_operator`; hardens `create_walkin_appointment_safe` & `convert_waitlist_entry_to_appointment`; revokes `anon` | Yes | **Verify via §4** → **APPLY** (security) |
| 31 | `20261124000000` | `subscription_settings.sql` | Tables `tenant_billing_profiles`, `subscription_invoices`, `subscription_payment_submissions`; alters `subscriptions`; func `ensure_tenant_subscription_workspace`; bucket `subscription-receipts`; 13 policies | Yes | **Verify via §4** → likely **apply** |
| 32 | `20261124125924` | `website_settings.sql` | Alters `tenant_settings` (`social_image_url`, `social_image_name`); policy `tenant_settings_select_member` | Yes | **Confirmed missing** → **APPLY** (depends on #14) |
| 33 | `20261124142502` | `onboarding_requested_slug.sql` | `application_businesses.requested_slug` + unique index; drops `NOT NULL` on `account_applications.phone` | Yes | **Verify via §4** → likely **apply** |
| 34 | `20261124142503` | `registration_email_codes.sql` | Table `registration_email_codes` (RLS on, service-role only) | **No** (`CREATE TABLE` without `IF NOT EXISTS`) | **Verify via §4** → **APPLY** if absent |
| 35 | `20261124192400` | `payments_module.sql` | Extends `payment_method`/`payment_status` enums; alters `payments` (VAT/void/refund cols), `appointments` (`payment_status`, `paid_cents`), `tenant_settings` (`vat_rate_percent`); 3 `payments` policies | Yes (note RLS caveat in §10) | **Verify via §4** → likely **apply** (see §10 risk on `payments` `staff` RLS) |
| 36 | `20261125103618` | `business_document_types.sql` | Inserts `government_id_back` + 48 business document types into `document_types`; updates `missing_required_documents` | Yes | **Verify via §4** → likely **apply** |
| 37 | `20261126104421` | `progressive_registration_documents.sql` | Updates `document_types.is_required` & BIR label; updates `missing_required_documents` to `security invoker` | Yes | **Verify via §4** → likely **apply** |

---

## 6. Execution plan (copy-pasteable commands)

> **CLI reference (**`supabase db push --help`** verified on v2.26.9):** Supported flags: `--dry-run`, `--include-all`, `--include-roles`, `--include-seed`, `--linked` (default `true`), `--local`, `-p/--password`, `--db-url`.
> **PROHIBITED ON PRODUCTION:**
> - **NEVER** run `supabase db reset` against production (wipes and rebuilds the database).
> - **NEVER** pass `--include-seed` on production (`supabase/config.toml:55-60` has `[db.seed] enabled = true` pointing to `./seed.sql` with demo data and dev credentials).

### Step 1 — Link project and capture current mismatch (read-only)

```
# 1. Verify CLI version and config compatibility
supabase --version

# 2. Link local workspace to production project (prompts for DB password from dashboard)
supabase link --project-ref kzeeiudtjgydkeygoeoj

# 3. Inspect current Local vs Remote migration history (read-only)
supabase migration list --linked

```

Expected initial `supabase migration list --linked` output:

- Remote column shows `00000`, `00001`, `00002` with blank Local entries.
- Local column shows all 37 `2026...` timestamps with blank Remote entries.

### Step 2 — Reconcile legacy rows & mark verified-present migrations as applied

Replace `<VERIFIED_VERSIONS>` below **strictly** with the versions proven 100% present by the §4 inventory (for example, `20261003124122 20261111081632 ...`). Do **not** include any version with missing columns, functions, or policies (such as `20261114103723` or `20261121081131`).

```
# 1. Remove legacy sequential entries from remote migration history
#    (confirm exact version strings from §4 Query #1 first)
supabase migration repair --linked --status reverted 00000 00001 00002

# 2. Mark ONLY inventory-verified local migrations as applied
#    Example (replace with exact list from your completed §5.2 table):
supabase migration repair --linked --status applied \
  20261003124122 \
  20261111081632
  # ... append ONLY versions confirmed 100% present by §4 SQL inventory

# 3. Verify updated Local vs Remote alignment
supabase migration list --linked

```

### Step 3 — Dry-run before writing anything

```
# Preview exactly which migrations would run (applies nothing)
supabase db push --linked --dry-run

# If any missing migration has an earlier timestamp than an already-repaired
# later migration, Supabase CLI skips it unless --include-all is passed:
supabase db push --linked --include-all --dry-run

```

**Mandatory stop-gate before Step 4:**

- Have a second engineer verify every file listed in the `--dry-run` output against the completed §5.2 table.
- Confirm **zero** already-applied non-idempotent files (`20261122144000`, `20261122144100`, `20261122144200`, `20261123094709`, `20261124142503`) appear in the push list if their objects already exist on remote.
- Confirm `--include-seed` is **not** set.

### Step 4 — Apply pending migrations

```
# Standard push (when all remaining migrations are strictly newer than repaired ones)
supabase db push --linked

# Or, if gaps exist earlier than a repaired version (confirmed in Step 3 dry-run):
supabase db push --linked --include-all

```

### Step 5 — Fallback for a partially-present or conflicting migration

If a specific migration is partially present on remote (e.g., table exists, one column/policy missing) or fails in `db push`:

1. **Stop** — do not pass `--status applied` on a failed migration.
2. Inspect the exact Postgres error and compare the migration file against §4 inventory output.
3. For an **idempotent** migration (`IF NOT EXISTS` / `CREATE OR REPLACE` / `DROP POLICY IF EXISTS`), run that single file inside a transaction in the **Supabase Dashboard SQL Editor**, verify every object exists, and then record it:
  ```
supabase migration repair --linked --status applied <version>

```
4. For a **non-idempotent** migration where some objects already exist, do **not** edit the historical migration file. Instead, apply only the missing idempotent statements via a **new forward-only timestamped migration** (`supabase migration new fix_<description>`) committed to the repo, or reconcile carefully in SQL Editor and verify parity before repairing history.

---

## 7. Verification checklist

Run all checks after Step 4 completes:

1. **Migration history parity:**
  ```
supabase migration list --linked

```
  - All 37 local timestamps appear in both `Local` and `Remote` columns; legacy `00000`/`00001`/`00002` are gone.
2. **Database object & security spot-checks (Dashboard SQL Editor):**
  ```sql
-- Confirm previously missing tenant_settings columns exist
select column_name
from information_schema.columns
where table_schema = 'public' and table_name = 'tenant_settings'
  and column_name in (
    'headline', 'supporting_message', 'cover_photo_url',
    'show_featured_services', 'business_category', 'hours_mon_fri',
    'page_title', 'social_image_url', 'vat_rate_percent'
  )
order by column_name;

-- Confirm previously missing tables exist
select table_name
from information_schema.tables
where table_schema = 'public'
  and table_name in (
    'customer_invitations', 'staff_invitations',
    'staff_email_change_requests', 'subscription_invoices',
    'registration_email_codes'
  )
order by table_name;

-- Confirm RLS is enabled on every public table
select relname
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;

-- Confirm anon has NO execute privilege on guarded RPCs
select routine_name, grantee
from information_schema.routine_privileges
where routine_schema = 'public'
  and grantee = 'anon'
  and routine_name in (
    'assert_tenant_operator',
    'create_walkin_appointment_safe',
    'convert_waitlist_entry_to_appointment',
    'reschedule_appointment',
    'missing_required_documents'
  );

```
  - Query 1 returns all 9 columns; Query 2 returns all 5 tables; Queries 3 and 4 return **0 rows**.
3. **Type generation & app build verification (against linked schema):**
  ```
supabase gen types typescript --linked > src/types/database.types.ts
npm run typecheck
npm run lint
npm run build

```
  - Review `git diff src/types/database.types.ts` (note: do not overwrite hand-maintained aliases without checking `docs/KNOWN-ISSUES.md` T3); `typecheck`, `lint` (0 errors, 0 warnings), and `build` pass.
4. **Production smoke tests (after app deploy):**
  - `/api/health` returns `200 OK`.
  - Public storefront `/[slug]` (e.g., `/bella-vita`) renders website settings (headline, services, contact, hours) without errors.
  - Business owner login (`/login`) → `/[slug]/dashboard` loads overview, appointments, customers, and website settings cleanly.
  - Admin portal (`/admin/login` → `/admin/verification`) loads applications and document types cleanly.
  - Cross-tenant sanity check: unauthenticated request to merchant dashboard/actions is rejected.

##

---

## CPG-215 — [MAN-DAS] Management Profile

- **Type:** Task · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Assignee:** Unassigned · **Reporter:** Kem Philip S. David
- **Parent:** CPG-67 (Development Phase)
- **Dates:** Due — · Created 2026-11-29 · Updated 2026-11-29
- **Linked GitHub PRs:** [#55 (MERGED)](https://github.com/kemdav/Fides/pull/55), [#82 (MERGED)](https://github.com/kemdav/Fides/pull/82)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-215

Account and profile management screen (`/[slug]/dashboard/account`) for signed-in workspace operators (Owner, Admin, Receptionist, Service Staff) in the Management Dashboard.

**Current State:**

- `/[slug]/dashboard/account` renders a read-only summary (avatar initials, full name, workspace role, email address, workspace name) and a Log out action, querying Supabase directly inside `page.tsx`.

**Core Capabilities:**

- **Profile Details CRUD:** View and update personal details (`full_name`, avatar/profile photo, and linked staff fields where applicable such as phone number, public title, and bio).
- **Account Security:** Change password (with current password verification) and self-service sign-in email update (reusing the verified email-change flow).
- **Workspace & Role Overview:** Display current workspace, assigned dashboard role, and read-only membership details (plus multi-workspace switching if the user belongs to multiple tenants).
- **Session Management:** Log out of the current device cleanly.

**Technical & Architecture Notes:**

- Follow Fides layering (`page.tsx` → service/queries → server actions with zod validation and `resolveTenantAccess` from `lib/merchant/access.ts`), removing direct Supabase queries from `page.tsx`.
- Enforce RLS and tenant safety; never trust client-supplied `tenantId` or `role`.
- Match Figma tokens/components (`Button`, `inputClasses`, `Modal`, Solar `Icon`) and verify responsive layout at desktop and `390px`.

---

## CPG-216 — Approved Design

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Parent:** CPG-215 ([MAN-DAS] Management Profile)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-216

---

## CPG-217 — Frontend

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Parent:** CPG-215 ([MAN-DAS] Management Profile)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-217

---

## CPG-218 — Backend

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Parent:** CPG-215 ([MAN-DAS] Management Profile)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-218

---

## CPG-219 — [ADM-POR] Platform Overview Dashboard

- **Type:** Task · **Status:** Done *(previously: Todo (Backend))* · **Priority:** High
- **Parent:** CPG-67 (Development Phase)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-219

Wire the Fides Admin Platform Overview (`/admin`) to live Supabase data so the admin portal landing screen reflects real platform metrics during operations and demos.

**Current State:**
* `src/app/(admin)/admin/page.tsx` and all overview widgets (`activity-chart.tsx`, `user-distribution.tsx`, `recent-decisions.tsx`, `account-follow-up.tsx`, `overview-queue.tsx`) render 100% hardcoded sample data (`sampleSubmissions`, `"Sample data"` badges, fake `"Alex Laurent"` decisions, and `"Olive & Oak Spa"`).

**Core Capabilities:**
* Replace static KPI counters and progress metrics with live aggregates from `tenants`, `account_applications`, `profiles`, and `tenant_subscriptions`.
* Populate the 7-day verification activity chart from real `account_applications` and `admin_activity_log` records.
* Populate user role distribution, recent admin decisions, pending verification queue, and follow-up cards from live database queries.
* Follow Fides layering (`page.tsx` → admin service/queries guarded by `requireAdminPortal()`).

---

## CPG-220 — [ADM-POR] Admin Activity & Audit Log Viewer

- **Type:** Task · **Status:** Done *(previously: Todo (Backend))* · **Priority:** High
- **Parent:** CPG-67 (Development Phase)
- **Linked GitHub PRs:** [#56 (MERGED)](https://github.com/kemdav/Fides/pull/56)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-220

Connect the Admin Activity Log screen (`/admin/activity`) to `public.admin_activity_log` so platform administrators can inspect real verification, tenant, and subscription audit events.

**Current State:**
* `src/components/admin/activity-log.tsx` and `src/lib/admin/activity.ts` render a hardcoded 3-item `activityEvents` array instead of querying `public.admin_activity_log`.

**Core Capabilities:**
* Query `public.admin_activity_log` (newest first, paginated) via a server-only admin queries module guarded by `requireAdminPortal()`.
* Support filtering by action category (approvals, rejections, suspensions, plan changes, tier edits) and searching by target business or admin actor.
* Ensure every admin mutation writes an immutable audit entry that appears immediately in `/admin/activity`.

---

## CPG-221 — [ADM-POR] Admin Portal Logout Flow

- **Type:** Task · **Status:** Done *(previously: Todo (Backend))* · **Priority:** High
- **Parent:** CPG-67 (Development Phase)
- **Linked GitHub PRs:** [#56 (MERGED)](https://github.com/kemdav/Fides/pull/56)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-221

Add a working sign-out flow to the Fides Admin Portal so administrators can end their session cleanly without clearing browser cookies manually.

**Current State:**
* `src/app/actions/admin-auth.ts` only implements `adminLogin`, and neither `src/components/admin/admin-shell.tsx` nor `src/components/admin/admin-topbar.tsx` includes a logout button.

**Core Capabilities:**
* Add an `adminLogout` server action in `src/app/actions/admin-auth.ts` that clears the admin session cookie, logs the sign-out event, and redirects to `/admin/login`.
* Add an accessible Sign Out button in `AdminShell` / `AdminTopbar` (verified on desktop and `390px` mobile).
* Verify visiting `/admin/*` after logout redirects back to `/admin/login`.

---

## CPG-222 — [ADM-POR] Bank-Transfer Subscription Payment Review Queue

- **Type:** Task · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** High
- **Parent:** CPG-67 (Development Phase)
- **Linked GitHub PRs:** [#56 (MERGED)](https://github.com/kemdav/Fides/pull/56)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-222

Build the admin review and settlement workflow for manual bank-transfer subscription payments submitted by merchants.

**Current State:**
* Merchants submit bank-transfer proofs into `public.subscription_payment_submissions` with `status: "pending_verification"` (and upload receipts to the `subscription-receipts` bucket via `src/app/actions/subscription.ts`), but there is no admin UI or server action to review or settle them.

**Core Capabilities:**
* List pending and historical `subscription_payment_submissions` inside the Admin Portal with merchant name, tier, invoice number, reference number, and submitted amount.
* Generate short-lived signed URLs to inspect uploaded proof-of-payment receipts from `subscription-receipts`.
* Provide **Approve** (marks submission approved, marks `subscription_invoices` paid, activates/renews `tenant_subscriptions`, records `admin_activity_log`, notifies owner) and **Reject** (requires reason, notifies owner) server actions guarded by `requireAdminPortal()`.

---

## CPG-223 — [Database] Unify Split Subscription Schema (subscription_plans vs subscription_tiers)

- **Type:** Task · **Status:** Done *(previously: Todo (Backend))* · **Priority:** High
- **Parent:** CPG-67 (Development Phase)
- **Linked GitHub PRs:** [#52 (MERGED)](https://github.com/kemdav/Fides/pull/52)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-223

Reconcile the two separate subscription catalog schemas currently used by different parts of Fides so pricing, tier names, and entitlements stay consistent across registration, admin portal, and merchant settings.

**Current State:**
* `src/lib/applications/service.ts` and `src/app/(site)/[slug]/dashboard/staff/page.tsx` read `public.subscription_plans` (`20261003124122_baseline.sql`).
* `src/app/actions/subscription.ts` reads `public.subscription_tiers` + `public.tier_features` (`20261111082432_admin.sql` & `20261124000000_subscription_settings.sql`).
* `/admin/subscription-tiers` currently uses hardcoded USD mock tiers disconnected from both tables.

**Core Capabilities:**
* Standardize on one canonical subscription tier & entitlements schema (`subscription_tiers` + `tier_features`) with PHP pricing.
* Add a forward-only migration updating foreign keys/references and regenerating `src/types/database.types.ts`.
* Update registration plan selection, `applications/service.ts`, staff seat limits, public pricing preview, and admin tier management to read/write the single source of truth.

---

## CPG-224 — [MAN-DAS] Customer Inquiries Inbox & Merchant Alerts

- **Type:** Task · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** High
- **Parent:** CPG-67 (Development Phase)
- **Linked GitHub PRs:** [#50 (MERGED)](https://github.com/kemdav/Fides/pull/50), [#68 (MERGED)](https://github.com/kemdav/Fides/pull/68)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-224

Give merchants a way to view, manage, and receive alerts for customer inquiries submitted through their public storefront Contact page.

**Current State:**
* `src/app/(site)/[slug]/contact/actions.ts` inserts storefront contact submissions into `public.inquiries`, but `inquiries` is never queried anywhere in `src/` and sends no email alert — customer messages are silently stranded in the database.

**Core Capabilities:**
* Add a merchant-facing Inquiries view/tab in the Management Dashboard (scoped via `resolveTenantAccess` and RLS) listing sender name, email/phone, message, timestamp, and read/resolved status.
* Support marking inquiries as read/resolved and providing quick reply/contact links.
* Send a transactional email notification to the business contact email (and create a merchant in-app notification) when a new storefront inquiry is submitted.

---

## CPG-225 — [MAN-DAS] Merchant & Staff In-App Notifications Center

- **Type:** Task · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** High
- **Parent:** CPG-67 (Development Phase)
- **Linked GitHub PRs:** [#48 (CLOSED)](https://github.com/kemdav/Fides/pull/48), [#49 (MERGED)](https://github.com/kemdav/Fides/pull/49)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-225

Build the in-app notification feed for signed-in workspace operators (Owner, Admin, Receptionist, Service Staff) in the Management Dashboard.

**Current State:**
* `CPG-87` only covers the customer-facing Notifications page on `[PROV-WEB]`. `public.notifications` (`20261111081932_appointments.sql`) has 0 references in `src/`, and there is no notification bell or feed in `MerchantSidebar` / dashboard pages.

**Core Capabilities:**
* Add a notification bell with unread badge and slide-over/page feed in the Management Dashboard using `public.notifications`.
* Emit notifications for key operational events: new online booking, booking pending approval, customer cancellation/reschedule, waitlist conversion/check-in, and new storefront inquiry.
* Support marking individual notifications or all notifications as read, scoped strictly to `(tenant_id, recipient_id)` via RLS.

---

## CPG-226 — [MAN-DAS] Service Categories CRUD & Service Photo Upload

- **Type:** Task · **Status:** Done *(previously: Todo (Backend))* · **Priority:** High
- **Parent:** CPG-67 (Development Phase)
- **Linked GitHub PRs:** [#61 (MERGED)](https://github.com/kemdav/Fides/pull/61)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-226

Allow merchants to manage their service categories and upload real service photos instead of relying on hardcoded placeholder imagery.

**Current State:**
* `src/components/merchant/services/service-modals.tsx` only lists existing `service_categories` in a dropdown; `src/app/actions/services.ts` has no actions to create, rename, reorder, or delete categories.
* `public.services` has no `image_url` column, `ServiceFormModal` has no image upload, and `src/lib/storefront/mappers.ts` hardcodes `"/images/storefront/Salon Service photograph.png"` for every service.

**Core Capabilities:**
* Add Service Category CRUD (create, rename, reorder, safe delete/archive) in the Services module with Zod validation and `resolveTenantAccess`.
* Add a forward-only migration adding `services.image_url` (and storage policy/bucket rules), plus image upload/preview/remove in `ServiceFormModal`.
* Render each service's uploaded photo on storefront Home, Services, and Booking cards with a clean fallback when no photo is set.

---

## CPG-227 — [MAN-DAS] Packages & Service Add-ons in Scheduling & Storefront

- **Type:** Task · **Status:** Done *(previously: In Review)* · **Priority:** High
- **Parent:** CPG-67 (Development Phase)
- **Linked GitHub PRs:** [#64 (MERGED)](https://github.com/kemdav/Fides/pull/64)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-227

Wire merchant-configured `packages` and `service_addons` from the database into the storefront booking flow and dashboard scheduling modals.

**Current State:**
* Merchants can create/edit `packages` and `service_addons` in Services (`src/app/actions/services.ts`), but neither table is queried in `appointments.ts`, `walk-ins.ts`, `new-appointment-modal.tsx`, `walk-in-modal.tsx`, or `src/lib/storefront/queries.ts`.
* `src/providers/storefront-service-page.tsx` renders static hardcoded `BOOKING_ADDONS` from `storefront-data.ts`.

**Core Capabilities:**
* Fetch active tenant `packages` and `service_addons` on the storefront Services and `/[slug]/book` pages, replacing static `BOOKING_ADDONS`.
* Support selecting packages and optional add-ons in `/[slug]/book`, New Appointment modal, and Walk-in modal, automatically adjusting total duration and price.
* Persist selected add-on/package line items on `appointment_services` so receipts, Payments, and Reports reflect accurate totals.

---

## CPG-228 — [MAN-DAS] Booking Rules Enforcement in Scheduling Flows

- **Type:** Task · **Status:** Done *(previously: Todo (Backend))* · **Priority:** High
- **Parent:** CPG-67 (Development Phase)
- **Linked GitHub PRs:** [#53 (CLOSED)](https://github.com/kemdav/Fides/pull/53), [#54 (MERGED)](https://github.com/kemdav/Fides/pull/54)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-228

Enforce the merchant's configured booking rules from `tenant_settings` across online booking, rescheduling, cancellation, and dashboard scheduling flows.

**Current State:**
* `src/app/actions/booking-settings.ts` saves `auto_confirm`, `booking_lead_time_minutes`, `max_advance_days`, `cancellation_window_hours`, `reschedule_window_hours`, `slot_interval_minutes`, `default_buffer_minutes`, and `staff_assignment_mode` to `tenant_settings`, but zero scheduling actions or SQL RPCs currently read or enforce them.

**Core Capabilities:**
* Enforce `auto_confirm` (set new online appointments to `confirmed` vs `pending_approval`).
* Enforce `booking_lead_time_minutes`, `max_advance_days`, `slot_interval_minutes`, and `default_buffer_minutes` during slot generation and booking submission.
* Enforce `cancellation_window_hours` and `reschedule_window_hours` on customer self-service actions (with clear user-facing policy messaging).
* Honor `staff_assignment_mode` (customer picks specific staff vs automatic assignment).

---

## CPG-229 — [PROV-WEB] Storefront Publish Gate, Dynamic Content & Sub-page SEO

- **Type:** Task · **Status:** Done *(previously: Todo (Backend))* · **Priority:** High
- **Parent:** CPG-67 (Development Phase)
- **Linked GitHub PRs:** [#65 (MERGED)](https://github.com/kemdav/Fides/pull/65)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-229

Make the public tenant storefront fully reflect live merchant configuration and respect the website publish gate.

**Current State:**
* `src/app/(site)/[slug]/layout.tsx` checks `tenant.status === "active"` but does not check `tenant_settings.is_published`, making unpublished storefronts publicly accessible.
* `src/components/storefront/storefront-about-page.tsx` renders hardcoded placeholder copy ("Our story", "Our mission", "What you can expect") and static images.
* `src/app/(site)/[slug]/page.tsx` fetches `staff` via `getStorefrontHomeData` but never renders a team section; `services/page.tsx` ignores fetched `categories` (no category filter tabs/chips); and `about/page.tsx` + `contact/page.tsx` omit `tenant_settings` SEO metadata.

**Core Capabilities:**
* Enforce `tenant_settings.is_published` in `(site)/[slug]/layout.tsx` (show a clean "Coming soon / not published" state or `notFound()` for public visitors while allowing owner preview).
* Replace hardcoded About page copy with tenant-configured `about`, business details, hours, and cover/brand assets.
* Render active staff cards on the storefront and add category filter chips on `/[slug]/services`.
* Wire `page_title`, `meta_description`, `allow_indexing`, and social metadata from `tenant_settings` across all storefront sub-pages.

---

## CPG-230 — [Platform] Automated Transactional Appointment Emails & Reminders

- **Type:** Task · **Status:** Done *(previously: Todo (Backend))* · **Priority:** High
- **Parent:** CPG-67 (Development Phase)
- **Dates:** Due 2026-12-06 · Created — · Updated —
- **Original URL:** https://peteros.atlassian.net/browse/CPG-230

Implement transactional email notifications for key appointment lifecycle events so customers and merchants stay informed automatically.

**Current State:**
* `src/lib/mail/emails.ts` only contains auth, registration, staff/customer invite, and billing reminder templates. No emails are sent on booking creation, approval, rejection, cancellation, reschedule, waitlist promotion, or before an appointment starts.

**Core Capabilities:**
* Add tenant-branded HTML email templates in `src/lib/mail/emails.ts` for: booking received (pending approval), booking confirmed (with check-in code/details), booking rejected/cancelled, booking rescheduled, waitlist slot assigned, and upcoming appointment reminder.
* Trigger lifecycle emails cleanly from the appointment and waitlist service layers (non-blocking, with masked PII in logs).
* Add a scheduled job / Edge Function (or cron endpoint) to send automated pre-appointment reminders.

---

## CPG-231 — [PROV-WEB] Customer Reviews & Ratings (Submission, Moderation & Display)

- **Type:** Task · **Status:** Done *(previously: To Do (Pages Development))* · **Priority:** Low
- **Parent:** CPG-67 (Development Phase)
- **Linked GitHub PRs:** [#58 (MERGED)](https://github.com/kemdav/Fides/pull/58)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-231

Build the end-to-end customer reviews and ratings feature backed by the existing `public.reviews` table.

**Current State:**
* `public.reviews` and `review_status` enum exist in `supabase/migrations/20261111082032_customers.sql` (schema subtask `CPG-184`), with 0 references, UI screens, or server actions in `src/`.

**Core Capabilities:**
* Allow authenticated customers with a `completed` appointment to submit a star rating (1–5) and written review.
* Provide merchant moderation controls in the Management Dashboard (approve/hide reviews, reply to feedback).
* Display approved reviews and aggregate rating summary on the tenant's public storefront.

---

## CPG-232 — [MAN-DAS] Progressive Business Verification in Settings

- **Type:** Task · **Status:** Done *(previously: Todo (Nice to Have))* · **Priority:** Low
- **Parent:** CPG-67 (Development Phase)
- **Linked GitHub PRs:** [#60 (MERGED)](https://github.com/kemdav/Fides/pull/60)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-232

Implement progressive compliance document management inside Merchant Settings so businesses can unlock regulated capabilities after initial onboarding (tracked in `docs/KNOWN-ISSUES.md` F9).

**Current State:**
* `src/lib/registration/document-requirements.ts` defines deferred compliance documents, but there is no Business Verification section under Website/Account Settings and no capability gating.

**Core Capabilities:**
* Add a Business Verification panel under Merchant Settings grouping deferred documents into: **Invoicing & BIR Tax Exports** (ATP/PTU, service invoices, registered books), **Public Storefront & Online Payouts** (address proof, barangay clearance, CTC, zoning, fire safety), and **Staff Health & Regulated Services** (LGU health cards, pathogen/sterilization training).
* Support uploading documents for admin review and applying each group's verification requirements when enabling the associated capability.

---

## CPG-233 — [Platform] Applicant Document Resubmission Portal

- **Type:** Task · **Status:** Done *(previously: Todo (Nice to Have))* · **Priority:** Low
- **Parent:** CPG-67 (Development Phase)
- **Linked GitHub PRs:** [#79 (MERGED)](https://github.com/kemdav/Fides/pull/79)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-233

Allow pending business applicants to upload deferred industry licenses or revised documents requested by a Fides administrator (tracked in `docs/KNOWN-ISSUES.md` F10).

**Current State:**
* Admin verification surfaces missing industry licenses and includes a `RequestChangesDialog` (`src/components/admin/verification-dialogs.tsx`), but applicants have no route or authenticated token flow to add or replace documents on an existing `account_applications` record (`src/lib/applications/service.ts`).

**Core Capabilities:**
* Add a secure applicant resubmission flow (token-linked from the admin's revision request email or accessible via application status).
* Allow uploading missing/updated documents into `application_documents` with validation and rate limiting (`limitByClient`).
* Transition the application back into the admin review queue and log the resubmission.

---

## CPG-234 — [MAN-DAS] Multi-Branch & Multi-Location Management

- **Type:** Task · **Status:** Done *(previously: Todo (Nice to Have))* · **Priority:** Low
- **Parent:** CPG-67 (Development Phase)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-234

Add multi-branch data modeling and workspace controls for merchants on higher subscription tiers.

**Current State:**
* `tier_features.multiple_branches` (`src/app/actions/subscription.ts`), `CPG-95`, and `CPG-141` reference multi-branch limits and add-on branches, but no `branches`/`locations` table, branch switcher, or branch-scoped scheduling exists.

**Core Capabilities:**
* Add `branches` schema with RLS and link staff, resources, business hours, and appointments to a branch.
* Add a branch switcher in `MerchantSidebar` and a Branches management screen under Configuration.
* Allow customers on the storefront booking flow to select a branch when a merchant operates multiple locations.

---

## CPG-235 — [MAN-DAS] Customer Notes Edit/Delete & DPA Data Export / Erasure

- **Type:** Task · **Status:** Done *(previously: Todo (Nice to Have))* · **Priority:** Low
- **Parent:** CPG-67 (Development Phase)
- **Linked GitHub PRs:** [#86 (MERGED)](https://github.com/kemdav/Fides/pull/86)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-235

Complete customer record lifecycle management and Philippine Data Privacy Act (DPA) compliance tools (tracked in `docs/KNOWN-ISSUES.md` O6).

**Current State:**
* `src/app/actions/customers.ts` and `customer-profile-view.tsx` allow creating `customer_notes` but not editing or deleting them. There is no customer data export or permanent deletion/anonymization flow.

**Core Capabilities:**
* Add edit and delete actions (with confirmation modal) for `customer_notes`.
* Implement a structured customer personal data export (JSON/CSV) for DPA data-access requests.
* Implement safe customer erasure/anonymization that removes PII while preserving anonymized financial/BIR ledger integrity.

---

## CPG-236 — [Platform] Subdomain Routing Rewrite & Custom Domain Resolution

- **Type:** Task · **Status:** Done *(previously: Todo (Nice to Have))* · **Priority:** Low
- **Parent:** CPG-67 (Development Phase)
- **Linked GitHub PRs:** [#87 (MERGED)](https://github.com/kemdav/Fides/pull/87)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-236

Enable true tenant subdomain routing (`<slug>.fides.app`) and verified custom domain routing to serve each merchant's storefront and dashboard directly on their own host.

**Current State:**
* `src/lib/supabase/middleware.ts` extracts `x-fides-tenant` from the hostname but calls `NextResponse.next()` without rewriting `<slug>.fides.app/*` to `/<slug>/*` (causing subdomains to render the platform landing page).
* `src/lib/tenant/get-tenant.ts` explicitly excludes custom domains even though Website Settings allows configuring and DNS-verifying them.

**Core Capabilities:**
* Rewrite `<slug>.fides.app/*` requests in `src/lib/supabase/middleware.ts` / `src/proxy.ts` to `/<slug>/*` while keeping platform and admin hosts isolated.
* Resolve verified `tenant_settings.custom_domain` hosts (cached lookup) to the matching active tenant slug.
* Verify links, redirects, cookies, and OAuth/auth callbacks work cleanly across path, subdomain, and custom-domain hosts.

---

## CPG-237 — [Platform] Automated Subscription Lifecycle Jobs & Runtime Entitlement Enforcement

- **Type:** Task · **Status:** Done *(previously: Todo (Nice to Have))* · **Priority:** Low
- **Parent:** CPG-67 (Development Phase)
- **Linked GitHub PRs:** [#80 (MERGED)](https://github.com/kemdav/Fides/pull/80)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-237

Automate SaaS subscription billing transitions and enforce subscription tier limits at runtime across Fides modules.

**Current State:**
* `src/app/actions/subscription.ts` records `scheduled_tier_id`, `cancel_at_period_end`, and `renewal_reminders_enabled`, and displays `tier_features` (`appointments_per_month`, `custom_domain_qr`, `reports_commissions`, `multiple_branches`), but no background jobs execute transitions and no module enforces those limits.

**Core Capabilities:**
* Add scheduled jobs / Edge Functions to apply scheduled plan changes at period end, process cancellations, expire trials, flag overdue invoices, and send automated renewal reminder emails.
* Create a shared server-side entitlement helper enforcing `appointments_per_month`, staff seat limits, custom domain/QR access, reports access, and branch caps with clear upgrade prompts.

---

## CPG-238 — [Platform] Online Payment Gateway Integration

- **Type:** Task · **Status:** Todo (Nice to Have) *(previously: To Do (To be Approved))* · **Priority:** Low
- **Assignee:** Trixie Dolera · **Reporter:** Kem Philip S. David
- **Parent:** CPG-67 (Development Phase)
- **Dates:** Due — · Created 2026-11-30 · Updated 2026-12-11
- **Original URL:** https://peteros.atlassian.net/browse/CPG-238

Integrate an online payment gateway (e.g., PayMongo / Xendit supporting GCash, Maya, and cards) for automated customer checkout and merchant subscription billing.

**Current State:**
* `CPG-102` (`src/app/actions/payments.ts`) records manual front-desk settlements only, and `CPG-95` (`src/app/actions/subscription.ts`) relies on manual bank-transfer receipt uploads.

**Core Capabilities:**
* Integrate webhook-verified online checkout for customer booking deposits/payments and automated refunds.
* Support automated merchant subscription billing and invoice settlement via gateway webhooks.
* Secure webhook endpoints with signature verification, idempotency keys, and audit logging.

---

## CPG-239 — [Platform] Legal, Help & Sitemap Completeness

- **Type:** Task · **Status:** Done *(previously: Todo (Nice to Have))* · **Priority:** Low
- **Parent:** CPG-67 (Development Phase)
- **Linked GitHub PRs:** [#84 (MERGED)](https://github.com/kemdav/Fides/pull/84)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-239

Add platform legal and support pages and keep search indexing metadata complete for public storefronts.

**Current State:**
* No `/privacy`, `/terms`, or Help/FAQ pages exist (needed for the DPA Terms/Privacy consent checkbox planned in `CPG-210`; footer "Help & Support" links to `/contact`).
* `src/app/sitemap.ts` only outputs `/` and `/register`, omitting `/contact` and published tenant storefronts (`/[slug]`).

**Core Capabilities:**
* Add `/privacy` (Philippine DPA-aligned Privacy Policy), `/terms` (Terms of Service), and a dedicated Help/FAQ page linked from the platform footer and registration/auth forms.
* Update `src/app/sitemap.ts` to include `/contact`, legal pages, and published active tenant storefronts where `allow_indexing = true`.

---

## CPG-240 — [Engineering] CI/CD Pipeline, Automated RLS Security Tests & E2E Suite

- **Type:** Task · **Status:** Done *(previously: Todo (Nice to Have))* · **Priority:** Low
- **Parent:** CPG-67 (Development Phase)
- **Linked GitHub PRs:** [#91 (MERGED)](https://github.com/kemdav/Fides/pull/91)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-240

Establish automated quality, security, and regression checks in CI (tracked in `docs/KNOWN-ISSUES.md` O1, Q1, Q2, S3).

**Current State:**
* No `.github/workflows` exist; `typecheck`, `lint`, `test`, and `npm audit` are run manually.
* Only 4 unit test files exist in `src/lib/__tests__/`; there are no automated cross-tenant RLS/RPC tests or Playwright E2E checks.

**Core Capabilities:**
* Add a GitHub Actions workflow running `npm run typecheck`, `npm run lint` (cached), `npm test`, and `npm audit --omit=dev` on every PR.
* Add automated SQL/script tests verifying Tenant A cannot read/write Tenant B data and `anon` cannot call guarded `SECURITY DEFINER` RPCs.
* Commit Playwright E2E smoke tests covering login, onboarding, booking, check-in, and `390px` mobile overflow checks.

---

## CPG-241 — [Engineering] Production Observability, Structured Logging & ADMIN_ACCOUNTS Guard

- **Type:** Task · **Status:** Done *(previously: Todo (Nice to Have))* · **Priority:** Low
- **Parent:** CPG-67 (Development Phase)
- **Linked GitHub PRs:** [#88 (MERGED)](https://github.com/kemdav/Fides/pull/88)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-241

Harden production operations, error visibility, and environment startup checks (tracked in `docs/KNOWN-ISSUES.md` A10, O3, O4, O5, S7).

**Current State:**
* `src/instrumentation.ts` now checks `REDIS_URL` in production, but unset `ADMIN_ACCOUNTS` still silently disables admin login.
* No structured logger (15 raw `console.log/warn/error` calls remain), no error tracking/uptime alerts on `/api/health`, and no documented automated migration or backup/restore drill.

**Core Capabilities:**
* Fail fast at production startup in `src/instrumentation.ts` when `ADMIN_ACCOUNTS` or `ADMIN_SESSION_SECRET` are missing.
* Replace ad-hoc `console.*` calls with a small structured PII-safe logger.
* Configure error tracking, `/api/health` uptime monitoring, and a documented staging/production migration & backup-restore runbook.

---

## CPG-242 — [Engineering] Remove Unauthenticated Demo Route & Finish Type / Validation Hygiene

- **Type:** Task · **Status:** Done *(previously: Todo (Nice to Have))* · **Priority:** Low
- **Parent:** CPG-67 (Development Phase)
- **Linked GitHub PRs:** [#93 (MERGED)](https://github.com/kemdav/Fides/pull/93)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-242

Clean up remaining demo stubs, stale database types, duplicated tenant guards, and missing Zod validation (tracked in `docs/KNOWN-ISSUES.md` T2, T3, A2, A4, A7).

**Current State:**
* `src/app/website-settings/page.tsx` exposes an unauthenticated demo preview backed by `isDemo: true` simulated fallbacks in `src/app/actions/website-settings.ts`.
* `src/types/database.types.ts` is hand-merged and stale (driving `as unknown as` and `as X` casts); `appointments.ts` and `walk-ins.ts` still miss Zod schemas on several actions; inline tenant guards remain duplicated; and legacy redirect routes (`/dashboard/**`, `/tenant-dashboard`, empty `(dashboard)/account/layout.tsx`) remain.

**Core Capabilities:**
* Remove `/website-settings` demo route and `isDemo` stubs once tenant website settings routing is complete, and prune unused legacy redirect routes.
* Regenerate `src/types/database.types.ts` via `supabase gen types typescript` and remove `as unknown as` casts.
* Consolidate tenant checks onto `resolveTenantAccess` and add Zod schemas to all remaining `appointments.ts` and `walk-ins.ts` actions.

---

## CPG-243 — Approved Design

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** High
- **Parent:** CPG-222 ([ADM-POR] Bank-Transfer Subscription Payment Review Queue)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-243

---

## CPG-244 — Frontend

- **Type:** Subtask · **Status:** In Review *(previously: To Do (To be Approved))* · **Priority:** High
- **Assignee:** Trixie Dolera · **Reporter:** Kem Philip S. David
- **Parent:** CPG-222 ([ADM-POR] Bank-Transfer Subscription Payment Review Queue)
- **Dates:** Due — · Created 2026-11-30 · Updated 2026-12-03
- **Original URL:** https://peteros.atlassian.net/browse/CPG-244

---

## CPG-245 — Backend

- **Type:** Subtask · **Status:** In Review *(previously: To Do (To be Approved))* · **Priority:** High
- **Assignee:** Trixie Dolera · **Reporter:** Kem Philip S. David
- **Parent:** CPG-222 ([ADM-POR] Bank-Transfer Subscription Payment Review Queue)
- **Dates:** Due — · Created 2026-11-30 · Updated 2026-12-03
- **Original URL:** https://peteros.atlassian.net/browse/CPG-245

---

## CPG-246 — Approved Design

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** High
- **Parent:** CPG-224 ([MAN-DAS] Customer Inquiries Inbox & Merchant Alerts)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-246

---

## CPG-247 — Frontend

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** High
- **Parent:** CPG-224 ([MAN-DAS] Customer Inquiries Inbox & Merchant Alerts)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-247

---

## CPG-248 — Backend

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** High
- **Parent:** CPG-224 ([MAN-DAS] Customer Inquiries Inbox & Merchant Alerts)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-248

---

## CPG-249 — Approved Design

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** High
- **Parent:** CPG-225 ([MAN-DAS] Merchant & Staff In-App Notifications Center)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-249

---

## CPG-250 — Frontend

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** High
- **Parent:** CPG-225 ([MAN-DAS] Merchant & Staff In-App Notifications Center)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-250

---

## CPG-251 — Backend

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** High
- **Parent:** CPG-225 ([MAN-DAS] Merchant & Staff In-App Notifications Center)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-251

---

## CPG-252 — [Database] Push Latest Migrations to Production & Verify Runtime

- **Type:** Task · **Status:** In Review *(previously: Todo (Backend))* · **Priority:** High
- **Assignee:** 12 STEM D- Duran, Excel · **Reporter:** Kem Philip S. David
- **Parent:** CPG-67 (Development Phase)
- **Dates:** Due 2026-12-08 · Created 2026-11-30 · Updated 2026-12-10
- **Original URL:** https://peteros.atlassian.net/browse/CPG-252

Push all latest schema migrations on `main` to production Supabase (`kzeeiudtjgydkeygoeoj`) and verify the live database and production deployment run cleanly without schema, RLS, or RPC errors.

## Current State & Migrations to Apply

`supabase/migrations/` now contains **46 timestamped migrations** (9 new migrations added since [CPG-214](https://peteros.atlassian.net/browse/CPG-214) reconciled production through `20261126104421_progressive_registration_documents.sql`):

* `20261126140000_close_client_write_holes.sql`
* `20261126150000_platform_admins.sql`
* `20261126160000_single_plan_catalog.sql`
* `20261127100000_payments_server_writes.sql`
* `20261127100100_admin_decisions.sql`
* `20261127110000_block_suspended_writes.sql`
* `20261127110100_appointment_balance_from_payments.sql`
* `20261129070517_changes_requested_status.sql`
* `20261129070518_application_change_requests.sql`

*(Include any additional forward-only migrations merged before execution.)*

## Rollout Steps

1. **Backup first:** Take a fresh production database backup before running any DDL.
2. **Audit migration parity:** Run `supabase migration list --linked` to confirm the exact diff between local `supabase/migrations/` and remote `supabase_migrations.schema_migrations`.
3. **Dry-run push:** Run `supabase db push --linked --dry-run` and verify every pending migration applies cleanly with **no `--include-seed`** flag and zero destructive drops.
4. **Apply migrations:** Run `supabase db push --linked` against production. Never edit previously applied migrations; fix any drift with a new forward-only timestamped migration.
5. **Post-migration data/auth checks:** Confirm `public.platform_admins` contains the active Supabase Auth platform admin account(s) required for `/admin/login` and that the unified subscription plan catalog (`single_plan_catalog`) is populated accurately.

## Verification Checklist

* `supabase migration list --linked` shows 100% parity between `Local` and `Remote` columns.
* All public tables have RLS enabled (`relrowsecurity = true`) and `anon` has no execute privileges on guarded `SECURITY DEFINER` RPCs.
* `public.platform_admins`, `public.application_change_requests`, updated `account_applications` statuses (`changes_requested`), payment triggers (`appointment_balance_from_payments`), and suspended-write blocks exist and function as expected.
* Production smoke tests pass after deploy:
  * `/api/health` returns `200 OK`.
  * Public storefront (`/[slug]`, `/services`, `/book`, `/about`, `/contact`) loads without schema or column errors.
  * Merchant login (`/login`) and dashboard (`/dashboard`, Appointments, Walk-ins, Customers, Services, Staff, Payments, Settings) read and write cleanly.
  * Admin login (`/admin/login`) and Admin Portal (`/admin`, Verification, Tenants, Subscription Tiers, Activity) operate against live production tables with zero errors.
  * Cross-tenant & unauthenticated access checks are properly rejected.

---

## CPG-253 — Approved Design

- **Type:** Subtask · **Status:** Done *(previously: Todo (Nice to Have))* · **Priority:** Low
- **Parent:** CPG-231 ([PROV-WEB] Customer Reviews & Ratings (Submission, Moderation & Display))
- **Original URL:** https://peteros.atlassian.net/browse/CPG-253

---

## CPG-254 — Frontend

- **Type:** Subtask · **Status:** Done *(previously: Todo (Nice to Have))* · **Priority:** Low
- **Parent:** CPG-231 ([PROV-WEB] Customer Reviews & Ratings (Submission, Moderation & Display))
- **Original URL:** https://peteros.atlassian.net/browse/CPG-254

---

## CPG-255 — Backend

- **Type:** Subtask · **Status:** Done *(previously: Todo (Nice to Have))* · **Priority:** Low
- **Parent:** CPG-231 ([PROV-WEB] Customer Reviews & Ratings (Submission, Moderation & Display))
- **Original URL:** https://peteros.atlassian.net/browse/CPG-255

---

## CPG-256 — Approved Design

- **Type:** Subtask · **Status:** Done *(previously: Todo (Nice to Have))* · **Priority:** Low
- **Parent:** CPG-232 ([MAN-DAS] Progressive Business Verification in Settings)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-256

---

## CPG-257 — Frontend

- **Type:** Subtask · **Status:** Done *(previously: Todo (Nice to Have))* · **Priority:** Low
- **Parent:** CPG-232 ([MAN-DAS] Progressive Business Verification in Settings)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-257

---

## CPG-258 — Backend

- **Type:** Subtask · **Status:** Done *(previously: Todo (Nice to Have))* · **Priority:** Low
- **Parent:** CPG-232 ([MAN-DAS] Progressive Business Verification in Settings)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-258

---

## CPG-259 — Approved Design

- **Type:** Subtask · **Status:** Done *(previously: Todo (Nice to Have))* · **Priority:** Low
- **Parent:** CPG-233 ([Platform] Applicant Document Resubmission Portal)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-259

---

## CPG-260 — Frontend

- **Type:** Subtask · **Status:** Done *(previously: Todo (Nice to Have))* · **Priority:** Low
- **Parent:** CPG-233 ([Platform] Applicant Document Resubmission Portal)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-260

---

## CPG-261 — Backend

- **Type:** Subtask · **Status:** Done *(previously: Todo (Nice to Have))* · **Priority:** Low
- **Parent:** CPG-233 ([Platform] Applicant Document Resubmission Portal)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-261

---

## CPG-262 — Approved Design

- **Type:** Subtask · **Status:** Done *(previously: Todo (Nice to Have))* · **Priority:** Low
- **Parent:** CPG-234 ([MAN-DAS] Multi-Branch & Multi-Location Management)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-262

---

## CPG-263 — Frontend

- **Type:** Subtask · **Status:** Done *(previously: Todo (Nice to Have))* · **Priority:** Low
- **Parent:** CPG-234 ([MAN-DAS] Multi-Branch & Multi-Location Management)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-263

---

## CPG-264 — Backend

- **Type:** Subtask · **Status:** Done *(previously: Todo (Nice to Have))* · **Priority:** Low
- **Parent:** CPG-234 ([MAN-DAS] Multi-Branch & Multi-Location Management)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-264

---

## CPG-265 — Approved Design

- **Type:** Subtask · **Status:** Todo (Nice to Have) · **Priority:** Low
- **Assignee:** Unassigned · **Reporter:** Kem Philip S. David
- **Parent:** CPG-238 ([Platform] Online Payment Gateway Integration)
- **Dates:** Due — · Created 2026-12-01 · Updated 2026-12-01
- **Original URL:** https://peteros.atlassian.net/browse/CPG-265

---

## CPG-266 — Frontend

- **Type:** Subtask · **Status:** Todo (Nice to Have) · **Priority:** Low
- **Assignee:** Unassigned · **Reporter:** Kem Philip S. David
- **Parent:** CPG-238 ([Platform] Online Payment Gateway Integration)
- **Dates:** Due — · Created 2026-12-01 · Updated 2026-12-01
- **Original URL:** https://peteros.atlassian.net/browse/CPG-266

---

## CPG-267 — Backend

- **Type:** Subtask · **Status:** Todo (Nice to Have) · **Priority:** Low
- **Assignee:** Unassigned · **Reporter:** Kem Philip S. David
- **Parent:** CPG-238 ([Platform] Online Payment Gateway Integration)
- **Dates:** Due — · Created 2026-12-01 · Updated 2026-12-01
- **Original URL:** https://peteros.atlassian.net/browse/CPG-267

---

## CPG-268 — Approved Design

- **Type:** Subtask · **Status:** Done *(previously: Todo (Nice to Have))* · **Priority:** Low
- **Parent:** CPG-239 ([Platform] Legal, Help & Sitemap Completeness)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-268

---

## CPG-269 — Frontend

- **Type:** Subtask · **Status:** Done *(previously: Todo (Nice to Have))* · **Priority:** Low
- **Parent:** CPG-239 ([Platform] Legal, Help & Sitemap Completeness)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-269

---

## CPG-270 — Backend

- **Type:** Subtask · **Status:** Done *(previously: Todo (Nice to Have))* · **Priority:** Low
- **Parent:** CPG-239 ([Platform] Legal, Help & Sitemap Completeness)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-270

---

## CPG-271 — [PROV-WEB] Customer Receipts Page

- **Type:** Task · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Parent:** CPG-67 (Development Phase)
- **Linked GitHub PRs:** [#81 (MERGED)](https://github.com/kemdav/Fides/pull/81)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-271

Customer-facing receipts and payment history page (`/[slug]/receipts`) for signed-in customers on a provider's storefront, allowing them to review past payments, inspect itemized breakdowns, and print or download receipts.

## Current State & Existing Foundations

* `public.payments` already includes the customer lookup index (`payments_tenant_customer_id_idx`) and the `payments_customer_select` RLS policy (`20261111082232_payments.sql`), restricting authenticated customers to read-only access on their own tenant-scoped payments.
* `public.payments` stores `amount_cents`, `net_cents`, `vat_cents`, `method`, `status` (`paid`, `partial`, `unpaid`, `refunded`, `voided`), `reference_number`, `paid_at`, `refunded_at`, `voided_at`, `appointment_id`, and `customer_id` (`20261124192400_payments_module.sql`).
* No customer-facing receipts route, receipt detail modal/page, or customer receipt PDF endpoint currently exists under `src/app/(site)/[slug]/`.

## Core Capabilities

* **Receipts History List (`/[slug]/receipts`):** Tenant-branded list of the signed-in customer's payments showing date, receipt/reference number, rendered service(s), payment method, status badge (`Paid`, `Partial`, `Refunded`, `Voided`), and total amount in PHP, with status/date filtering and clean empty/loading states.
* **Itemized Receipt Detail View:** Modal or detail route (`/[slug]/receipts/[paymentId]`) displaying business details (`tenants` / `tenant_settings`), customer name, appointment date/time and staff, itemized services (`appointment_services`), net subtotal (`net_cents`), VAT (`vat_cents` when applicable), total paid (`amount_cents`), payment method, reference number, and refund/void status details if applicable.
* **Print & Downloadable PDF Receipt:** Printable receipt layout and downloadable PDF export (reusing the server-side PDF pattern established for subscription invoices in `src/app/api/merchant/subscription/invoices/[invoiceId]/pdf/route.ts`) with a clear operational receipt notice when applicable.
* **Navigation & Cross-Linking:** Accessible from the signed-in storefront account menu (`CPG-210`) and linked directly from paid appointments in My Appointments (`CPG-86`).

## Technical & Security Requirements

* Guard `/[slug]/receipts` and any PDF/download route with tenant-scoped customer access (`requireCustomerAccess(slug)` from `CPG-210`); redirect unauthenticated users to `/[slug]/login?redirect=/[slug]/receipts` and return `404` for inactive/missing tenants or cross-tenant payment IDs.
* Follow Fides layering (`page.tsx` → `src/features/customer-receipts/` service, server-only queries, typed mappers, Zod param schemas) with zero direct Supabase queries in `page.tsx` or client components.
* Confirm customer-self RLS on `payments`, `appointments`, and `appointment_services` so joined line items load cleanly while never exposing internal merchant `notes` or `customer_notes`.
* Reuse `StorefrontHeader`, `StorefrontFooter`, tenant branding tokens, `Button`, `Modal`, and Solar `Icon`; verify accessibility and layout at desktop and `390px` mobile.

---

## CPG-272 — Approved Design

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Parent:** CPG-271 ([PROV-WEB] Customer Receipts Page)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-272

---

## CPG-273 — Frontend

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Parent:** CPG-271 ([PROV-WEB] Customer Receipts Page)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-273

---

## CPG-274 — Backend

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Parent:** CPG-271 ([PROV-WEB] Customer Receipts Page)
- **Linked GitHub PRs:** [#85 (MERGED)](https://github.com/kemdav/Fides/pull/85)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-274

---

## CPG-275 — [Platform] Interactive In-App Guided Tutorial (Merchant Dashboard & Customer Storefront)

- **Type:** Task · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Parent:** CPG-67 (Development Phase)
- **Linked GitHub PRs:** [#92 (MERGED)](https://github.com/kemdav/Fides/pull/92)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-275

Build a step-by-step interactive in-app guided tour (spotlights and anchored tooltips with Next, Back, Skip, and Replay controls) to onboard first-time users across both the **Merchant Management Dashboard (`[MAN-DAS]`)** and the **Customer Storefront / Booking Portal (`[PROV-WEB]`)**.

## Core Capabilities

### 1. Merchant Management Dashboard Tour (`[MAN-DAS]` — `/[slug]/dashboard/*`)
* **First-Visit Auto-Launch (Role-Aware):** Automatically launches on first dashboard visit for newly onboarded owners and invited staff, tailoring steps to the user's workspace role (`owner`/`admin` vs `receptionist`/`staff`).
* **Guided Steps:** Walks operators through key controls — Overview KPIs & daily schedule, Appointments & QR check-in trigger, Walk-ins & waiting list, Services catalog, Staff & Availability, Payments & Reports, and Configuration (Website, Booking, and Subscription Settings for owners).
* **Skip & Replay:** Can be skipped or closed at any time and replayed on demand from a "Replay tutorial" action in `MerchantSidebar` or Management Profile (`/[slug]/dashboard/account`).

### 2. Customer Storefront & Booking Tour (`[PROV-WEB]` — `/[slug]/*`)
* **Non-Intrusive Storefront Walkthrough:** Guides customers through browsing services (`/[slug]/services`), booking an appointment (`/[slug]/book`), using their one-time QR code at check-in, and accessing My Appointments, Receipts, and Profile after sign-in.
* **Guest & Signed-In Support:** Never blocks guest browsing; dismissible immediately via Skip or `Esc`, and replayable from the storefront header/account menu.

### 3. Shared Interactive Tour Engine & Persistence
* **Reusable Spotlight/Tooltip Engine:** Step indicator (`Step X of Y`), element highlight/spotlight, anchored tooltip on desktop, and responsive bottom-sheet/card positioning on `390px` mobile with zero horizontal overflow.
* **Progress Persistence:** Persist per-user, per-surface completion/dismissal state in Supabase via a forward-only timestamped migration with RLS (so authenticated users do not see the tour again across devices), with `localStorage` fallback for unauthenticated storefront guests.

## Technical & Accessibility Requirements

* Follow Fides layering (`src/features/tutorial/` Zod schema, service, server-only queries, reusable tour provider/components) and thin server actions — no direct Supabase calls in components or `page.tsx`.
* Keep tenant isolation strict via `resolveTenantAccess` (merchant) and `requireCustomerAccess` (customer); never trust client-supplied `tenantId` or `role`.
* Reuse Fides tokens (`src/app/globals.css`), `Button`, Solar `Icon`, and existing floating/popover positioning helpers (`src/components/ui/use-anchored-popover.ts`).
* Full keyboard support (`Esc` to skip, focus-visible ring, `aria-live` step updates, accessible labels) and responsive verification at desktop and `390px`.

---

## CPG-276 — Approved Design

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Assignee:** Kem Philip S. David · **Reporter:** Kem Philip S. David
- **Parent:** CPG-275 ([Platform] Interactive In-App Guided Tutorial (Merchant Dashboard & Customer Storefront))
- **Dates:** Due — · Created 2026-12-08 · Updated 2026-12-08
- **Original URL:** https://peteros.atlassian.net/browse/CPG-276

---

## CPG-277 — Frontend

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Parent:** CPG-275 ([Platform] Interactive In-App Guided Tutorial (Merchant Dashboard & Customer Storefront))
- **Original URL:** https://peteros.atlassian.net/browse/CPG-277

---

## CPG-278 — Backend

- **Type:** Subtask · **Status:** Done *(previously: To Do (To be Approved))* · **Priority:** Medium
- **Parent:** CPG-275 ([Platform] Interactive In-App Guided Tutorial (Merchant Dashboard & Customer Storefront))
- **Linked GitHub PRs:** [#90 (MERGED)](https://github.com/kemdav/Fides/pull/90)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-278

---

## CPG-279 — [Customer Portal] Wire Customer Overview cancel booking to database action

- **Type:** Task · **Status:** In Review · **Priority:** High
- **Assignee:** Kem Philip S. David · **Reporter:** Kem Philip S. David
- **Labels:** `audit-blocker`
- **Linked GitHub PRs:** [#95 (OPEN)](https://github.com/kemdav/Fides/pull/95)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-279

`src/components/customer/customer-dialogs.tsx` (L101-L116) and `src/components/customer/customer-dashboard-shell.tsx` (L80-L92) currently mutate unused local preview state and show "Appointment Cancelled" without calling the backend.

**Acceptance Criteria:**
- Wire the Cancel Booking dialog in Customer Overview (`/[slug]/customer/dashboard`) to `cancelCustomerAppointmentAction`.
- Show loading/error states and refresh `router.refresh()` + notification inbox on success.
- Verify cancelled appointments disappear from Upcoming Appointments after reload.

---

## CPG-280 — [Customer Portal] Fix Customer Overview View Pass QR code to use real appointment ID

- **Type:** Task · **Status:** In Review *(previously: To Do (To be Approved))* · **Priority:** High
- **Assignee:** Kem Philip S. David · **Reporter:** Kem Philip S. David
- **Labels:** `audit-blocker`
- **Linked GitHub PRs:** [#96 (OPEN)](https://github.com/kemdav/Fides/pull/96)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-280

`src/components/customer/customer-dialogs.tsx` (L180-L181) renders `FIDES-PREVIEW-${booking.id}` with "Sample QR pass for this preview." Scanning this with the Merchant QR Check-In scanner fails.

**Acceptance Criteria:**
- Pass the real `booking.id` to `AppointmentCheckInCode` (matching My Bookings).
- Remove the preview disclaimer text.
- Verify optical/manual QR check-in succeeds using the pass from Customer Overview.

---

## CPG-281 — [Customer Portal] Enable My Bookings redirect for all tenants (remove bella-vita guard)

- **Type:** Task · **Status:** In Review *(previously: To Do (To be Approved))* · **Priority:** High
- **Assignee:** Kem Philip S. David · **Reporter:** Kem Philip S. David
- **Labels:** `audit-blocker`
- **Linked GitHub PRs:** [#98 (OPEN)](https://github.com/kemdav/Fides/pull/98)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-281

`src/app/(site)/[slug]/customer/bookings/page.tsx` (L5-L10) only redirects to `/[slug]/customer/appointments` when `slug === "bella-vita"`, showing a "coming soon" placeholder (`CustomerPlaceholder`) for every other tenant. Customer sidebar, Overview, Services, and the Customer Tutorial all link to `/[slug]/customer/bookings`.

**Acceptance Criteria:**
- Redirect all tenants from `/[slug]/customer/bookings` to `/${slug}/customer/appointments` unconditionally.
- Verify clicking "My Bookings" and "View all bookings" works for any newly created tenant.

---

## CPG-282 — [Auth] Wire /[slug]/forgot-password to real password reset flow

- **Type:** Task · **Status:** In Review *(previously: To Do (To be Approved))* · **Priority:** High
- **Assignee:** Kem Philip S. David · **Reporter:** Kem Philip S. David
- **Labels:** `audit-blocker`
- **Linked GitHub PRs:** [#99 (OPEN)](https://github.com/kemdav/Fides/pull/99)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-282

`src/components/customer/auth/customer-forgot-password-view.tsx` (L27-L35) is an unwired stub (`// todo(customer-auth)`) that shows a fake "Reset link sent" modal without sending any email.

**Acceptance Criteria:**
- Wire `/[slug]/forgot-password` to the real `requestPasswordReset` action (or reuse `ForgotPasswordFlow`).
- Verify submitting a valid email sends a reset code/email and completes password reset end-to-end.

---

## CPG-283 — [Storefront] Connect AI Concierge drawer to backend actions (or scope out for v1.0)

- **Type:** Task · **Status:** To Do (To be Approved) · **Priority:** High
- **Assignee:** Kem Philip S. David · **Reporter:** Kem Philip S. David
- **Labels:** `audit-blocker`
- **Linked GitHub PRs:** [#103 (OPEN)](https://github.com/kemdav/Fides/pull/103)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-283

`src/components/storefront/concierge/concierge-drawer.tsx` (L112-L140) runs only the local hardcoded `concierge-script.ts` and never calls the built server actions in `src/app/actions/concierge.ts` (`loadConciergeContextAction`, `sendConciergeMessageAction`, `previewConciergeBookingAction`, `confirmConciergeBookingAction`), and confirming a booking saves nothing (`CPG-131`). This also conflicts with the Gemini AI Concierge claim in `docs/TECHNICAL-RELEASE-DOSSIER.md`.

**Acceptance Criteria:**
- Either wire `ConciergeDrawer` to the live server actions so chat + booking confirmation persist to Supabase, OR hide/scope out the concierge drawer and update `docs/TECHNICAL-RELEASE-DOSSIER.md` accordingly.

---

## CPG-284 — [Merchant Dashboard] Wire Merchant Reviews page to live Supabase actions (F19)

- **Type:** Task · **Status:** To Do (To be Approved) · **Priority:** High
- **Assignee:** Kem Philip S. David · **Reporter:** Kem Philip S. David
- **Labels:** `audit-blocker`
- **Linked GitHub PRs:** [#102 (OPEN)](https://github.com/kemdav/Fides/pull/102)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-284

Customers submit real reviews to Supabase (`src/app/actions/reviews.ts`, `src/components/customer/customer-review-experience.tsx`), but `src/app/(site)/[slug]/dashboard/reviews/page.tsx` (L16) 404s for non-`bella-vita` tenants and reads from the demo browser store instead of `listMerchantReviewsAction`, `moderateReviewAction`, and `replyToReviewAction`.

**Acceptance Criteria:**
- Remove the `slug !== reviewsWorkspace` restriction and wire `ReviewsView` to the live server actions in `src/app/actions/reviews.ts` (or explicitly gate/document as cut scope for v1.0).
- Verify a review submitted by a customer appears in Merchant Reviews, can be approved/replied to, and renders on the storefront.

---

## CPG-285 — [Security] Remove prod-backup-20261126.sql from repo root and close S1/S10/S12 audit blockers

- **Type:** Task · **Status:** In Review *(previously: To Do (To be Approved))* · **Priority:** High
- **Assignee:** Kem Philip S. David · **Reporter:** Kem Philip S. David
- **Labels:** `audit-blocker`
- **Linked GitHub PRs:** [#97 (OPEN)](https://github.com/kemdav/Fides/pull/97)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-285

Audit hard-gate security hygiene items:
- `prod-backup-20261126.sql` is currently untracked in the repo root and `*.sql` backups are not in `.gitignore`.
- `S1` (old Gmail app password) and `S10` (old test account password in `supabase/snippets/`) remain in git history and must be confirmed revoked/rotated.
- `S12`: RLS currently allows any business member to read `subscription_invoices` instead of restricting to owners and admins.

**Acceptance Criteria:**
- Move `prod-backup-20261126.sql` out of the repo and add backup SQL ignore rules to `.gitignore`.
- Confirm `S1` and `S10` credentials are revoked/rotated and update `docs/KNOWN-ISSUES.md`.
- Add a migration narrowing `subscription_invoices` select RLS policy to owners/admins only (`S12`).

---

## CPG-286 — [Release] Finalize Technical Release Dossier, live URL/monitoring proof, and demo accounts

- **Type:** Task · **Status:** In Review *(previously: To Do (To be Approved))* · **Priority:** High
- **Assignee:** Kem Philip S. David · **Reporter:** Kem Philip S. David
- **Labels:** `audit-blocker`
- **Linked GitHub PRs:** [#100 (MERGED)](https://github.com/kemdav/Fides/pull/100)
- **Original URL:** https://peteros.atlassian.net/browse/CPG-286

Pre-submission hard-gate items in `docs/TECHNICAL-RELEASE-DOSSIER.md`:
- Line 43 lists `/admin/applications`, which does not exist (actual route is `/admin/verification`).
- `[TBD]` placeholders remain for Pitch Video, Walkthrough Video(s) with per-member timestamps, SDD/SRS/SPMP links, and Jira board link.
- Live production URL (`https://fides-swart.vercel.app`), `/api/health`, `UPTIME_ENABLED=true`, Sentry error reporting, and all 4 persona demo accounts must be verified in incognito.

**Acceptance Criteria:**
- Fix `/admin/applications` -> `/admin/verification` and fill all `[TBD]` sections in `docs/TECHNICAL-RELEASE-DOSSIER.md`.
- Verify all 4 persona demo accounts work on the live URL in incognito and monitoring proof is attached.
- Export final dossier as PDF/DOCX for submission.

---
