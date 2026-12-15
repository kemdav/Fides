# Fides (`CPG`) Jira Ticket Archive

Complete offline recovery of the `CPG` Jira board from `peteros.atlassian.net` after tenant deactivation (`403 suspended-payment`), reconciled with the final live board snapshot from **2026-12-12 01:36 +08:00** and cross-linked to GitHub Pull Requests (`kemdav/Fides`).

## Files in This Archive

| File | Purpose |
| --- | --- |
| [`cpg-tickets.json`](./cpg-tickets.json) | Structured JSON backup of all recovered tickets, metadata, linked PRs, and Markdown descriptions |
| [`cpg-tickets.csv`](./cpg-tickets.csv) | RFC-4180 CSV ready to import into GitHub Projects, Notion, Linear, Google Sheets, or another Jira site |
| [`cpg-tickets-full.md`](./cpg-tickets-full.md) | Human-readable archive with full ticket descriptions |

## Recovery Summary

- **Total tickets recovered:** 239 (`CPG-7` – `CPG-286`)
- **Tickets with full descriptions:** 90
- **Tickets linked to GitHub PRs:** 74

### By Final Status (as of 2026-12-12 01:36 +08:00)

| Status | Count |
| --- | ---: |
| Done | 222 |
| In Review | 9 |
| Todo (Nice to Have) | 4 |
| In Progress (Design) | 2 |
| To Do (To be Approved) | 2 |

### By Issue Type

| Type | Count |
| --- | ---: |
| Task | 121 |
| Subtask | 112 |
| Epic | 6 |

## Open / Non-Done Tickets (17)

| Key | Type | Priority | Status | Assignee | Parent | Summary | Linked PRs |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPG-72 | Epic | Medium | In Progress (Design) | Kem Philip S. David | — | Refinement Phase | — |
| CPG-73 | Epic | Medium | In Progress (Design) | Kem Philip S. David | — | Deployment | — |
| CPG-238 | Task | Low | Todo (Nice to Have) | Trixie Dolera | CPG-67 | [Platform] Online Payment Gateway Integration | — |
| CPG-244 | Subtask | High | In Review | Trixie Dolera | CPG-222 | Frontend | — |
| CPG-245 | Subtask | High | In Review | Trixie Dolera | CPG-222 | Backend | — |
| CPG-252 | Task | High | In Review | 12 STEM D- Duran, Excel | CPG-67 | [Database] Push Latest Migrations to Production & Verify Runtime | — |
| CPG-265 | Subtask | Low | Todo (Nice to Have) | Unassigned | CPG-238 | Approved Design | — |
| CPG-266 | Subtask | Low | Todo (Nice to Have) | Unassigned | CPG-238 | Frontend | — |
| CPG-267 | Subtask | Low | Todo (Nice to Have) | Unassigned | CPG-238 | Backend | — |
| CPG-279 | Task | High | In Review | Kem Philip S. David | — | [Customer Portal] Wire Customer Overview cancel booking to database action | [#95 (OPEN)](https://github.com/kemdav/Fides/pull/95) |
| CPG-280 | Task | High | In Review | Kem Philip S. David | — | [Customer Portal] Fix Customer Overview View Pass QR code to use real appointment ID | [#96 (OPEN)](https://github.com/kemdav/Fides/pull/96) |
| CPG-281 | Task | High | In Review | Kem Philip S. David | — | [Customer Portal] Enable My Bookings redirect for all tenants (remove bella-vita guard) | [#98 (OPEN)](https://github.com/kemdav/Fides/pull/98) |
| CPG-282 | Task | High | In Review | Kem Philip S. David | — | [Auth] Wire /[slug]/forgot-password to real password reset flow | [#99 (OPEN)](https://github.com/kemdav/Fides/pull/99) |
| CPG-283 | Task | High | To Do (To be Approved) | Kem Philip S. David | — | [Storefront] Connect AI Concierge drawer to backend actions (or scope out for v1.0) | [#103 (OPEN)](https://github.com/kemdav/Fides/pull/103) |
| CPG-284 | Task | High | To Do (To be Approved) | Kem Philip S. David | — | [Merchant Dashboard] Wire Merchant Reviews page to live Supabase actions (F19) | [#102 (OPEN)](https://github.com/kemdav/Fides/pull/102) |
| CPG-285 | Task | High | In Review | Kem Philip S. David | — | [Security] Remove prod-backup-20261126.sql from repo root and close S1/S10/S12 audit blockers | [#97 (OPEN)](https://github.com/kemdav/Fides/pull/97) |
| CPG-286 | Task | High | In Review | Kem Philip S. David | — | [Release] Finalize Technical Release Dossier, live URL/monitoring proof, and demo accounts | [#100 (MERGED)](https://github.com/kemdav/Fides/pull/100) |

## Complete Ticket Index

| Key | Type | Priority | Status | Parent | Summary | Linked PRs |
| --- | --- | --- | --- | --- | --- | --- |
| CPG-7 | Epic | Medium | Done | — | Project Definition | — |
| CPG-9 | Task | Medium | Done | — | Project Identification | — |
| CPG-10 | Task | Medium | Done | CPG-7 | Project Identification | — |
| CPG-11 | Task | Medium | Done | CPG-7 | Define Project Scope | — |
| CPG-12 | Task | Medium | Done | CPG-7 | Requirements Gathering | — |
| CPG-13 | Task | Medium | Done | CPG-7 | Project Proposal Presentation | — |
| CPG-14 | Epic | Medium | Done | — | Documentation Phase | — |
| CPG-15 | Task | Medium | Done | CPG-14 | Project Proposal Document | — |
| CPG-16 | Task | Medium | Done | CPG-14 | Software Design Document | — |
| CPG-17 | Task | Medium | Done | CPG-14 | Software Requirements Specification | — |
| CPG-18 | Epic | Medium | Done | — | Design Phase | — |
| CPG-20 | Task | Medium | Done | CPG-18 | Setting Environment | — |
| CPG-21 | Task | Medium | Done | CPG-20 | Set-up Figma | — |
| CPG-22 | Task | Medium | Done | CPG-67 | Setting Environment | — |
| CPG-23 | Task | Medium | Done | CPG-22 | Set-up Github | — |
| CPG-24 | Task | Medium | Done | CPG-18 | UI/UX Design | — |
| CPG-25 | Task | Medium | Done | CPG-24 | Atomic Design System | — |
| CPG-32 | Task | Medium | Done | CPG-22 | Set-up Supabase | — |
| CPG-60 | Task | Medium | Done | CPG-67 | Authentication | [#6](https://github.com/kemdav/Fides/pull/6) |
| CPG-61 | Subtask | Medium | Done | CPG-60 | Request Account | [#3](https://github.com/kemdav/Fides/pull/3) |
| CPG-62 | Subtask | Medium | Done | CPG-60 | Reset Account Request | — |
| CPG-63 | Task | Medium | Done | CPG-60 | Log In / Log Out | [#2](https://github.com/kemdav/Fides/pull/2) |
| CPG-64 | Task | Medium | Done | CPG-60 | Authentication Error Handling | — |
| CPG-67 | Epic | Medium | Done | — | Development Phase | [#5](https://github.com/kemdav/Fides/pull/5), [#8](https://github.com/kemdav/Fides/pull/8), [#59](https://github.com/kemdav/Fides/pull/59) |
| CPG-71 | Task | Medium | Done | CPG-14 | Software Project Management Plan | — |
| CPG-72 | Epic | Medium | In Progress (Design) | — | Refinement Phase | — |
| CPG-73 | Epic | Medium | In Progress (Design) | — | Deployment | — |
| CPG-74 | Task | Medium | Done | CPG-67 | Global Platform Landing Page | [#9](https://github.com/kemdav/Fides/pull/9) |
| CPG-75 | Task | Medium | Done | CPG-74 | Approved Design | — |
| CPG-76 | Subtask | Medium | Done | CPG-74 | Frontend | — |
| CPG-77 | Subtask | Medium | Done | CPG-74 | Backend | — |
| CPG-79 | Task | Medium | Done | CPG-67 | [PROV-WEB] Landing Page | — |
| CPG-80 | Task | Medium | Done | CPG-67 | [PROV-WEB] Home Page | [#15](https://github.com/kemdav/Fides/pull/15), [#51](https://github.com/kemdav/Fides/pull/51), [#76](https://github.com/kemdav/Fides/pull/76), [#82](https://github.com/kemdav/Fides/pull/82) |
| CPG-81 | Task | Medium | Done | CPG-67 | [PROV-WEB] Services Page | — |
| CPG-82 | Task | Medium | Done | CPG-67 | [PROV-WEB] About and Contact Page | [#12](https://github.com/kemdav/Fides/pull/12) |
| CPG-83 | Task | Medium | Done | CPG-67 | [PROV-WEB] My Profile Page | — |
| CPG-84 | Task | Medium | Done | CPG-67 | [PROV-WEB] Book an Appointment Page | [#59](https://github.com/kemdav/Fides/pull/59), [#71](https://github.com/kemdav/Fides/pull/71) |
| CPG-85 | Task | Medium | Done | CPG-67 | [PROV-WEB] Review and Confirmation Screen with one-time QR code | [#59](https://github.com/kemdav/Fides/pull/59), [#77](https://github.com/kemdav/Fides/pull/77) |
| CPG-86 | Task | Medium | Done | CPG-67 | [PROV-WEB] My Appointments Page | [#58](https://github.com/kemdav/Fides/pull/58) |
| CPG-87 | Task | Medium | Done | CPG-67 | [PROV-WEB] Notifications Page | [#67](https://github.com/kemdav/Fides/pull/67) |
| CPG-88 | Task | Medium | Done | CPG-67 | [PROV-WEB] AI Concierge Chat Drawer and Booking Confirmation Modal | [#89](https://github.com/kemdav/Fides/pull/89) |
| CPG-89 | Task | Medium | Done | CPG-67 | [ADM-POR] Verification Review Screen | — |
| CPG-90 | Task | Medium | Done | CPG-67 | [ADM-POR] Tenant and Subscription Overview | — |
| CPG-91 | Task | Medium | Done | CPG-67 | [ADM-POR] Portal Subscription Tier Management | — |
| CPG-92 | Task | Medium | Done | CPG-67 | [MAN-DAS] Overview | — |
| CPG-93 | Task | Medium | Done | CPG-67 | [MAN-DAS] Website Settings | [#11](https://github.com/kemdav/Fides/pull/11), [#27](https://github.com/kemdav/Fides/pull/27) |
| CPG-94 | Task | Medium | Done | CPG-67 | [MAN-DAS] Booking Settings | [#24](https://github.com/kemdav/Fides/pull/24) |
| CPG-95 | Task | Medium | Done | CPG-67 | [MAN-DAS] Subscription Settings | [#33](https://github.com/kemdav/Fides/pull/33) |
| CPG-96 | Task | Medium | Done | CPG-67 | [MAN-DAS] Service Management | [#29](https://github.com/kemdav/Fides/pull/29) |
| CPG-97 | Task | Medium | Done | CPG-67 | [MAN-DAS] Staff and Permissions | [#28](https://github.com/kemdav/Fides/pull/28) |
| CPG-98 | Task | Medium | Done | CPG-67 | [MAN-DAS] Availability and Resources | [#40](https://github.com/kemdav/Fides/pull/40) |
| CPG-99 | Task | Medium | Done | CPG-67 | [MAN-DAS] Customer Management | [#25](https://github.com/kemdav/Fides/pull/25) |
| CPG-100 | Task | Medium | Done | CPG-67 | [MAN-DAS] Add Walk-in Form and Waiting List | [#19](https://github.com/kemdav/Fides/pull/19), [#23](https://github.com/kemdav/Fides/pull/23) |
| CPG-101 | Task | Medium | Done | CPG-67 | [MAN-DAS] QR Check-in Scanner | [#42](https://github.com/kemdav/Fides/pull/42), [#57](https://github.com/kemdav/Fides/pull/57) |
| CPG-102 | Task | Medium | Done | CPG-67 | [MAN-DAS] Payments | [#34](https://github.com/kemdav/Fides/pull/34) |
| CPG-103 | Task | Medium | Done | CPG-67 | [MAN-DAS] Reports, including the BIR Report View | [#41](https://github.com/kemdav/Fides/pull/41), [#66](https://github.com/kemdav/Fides/pull/66) |
| CPG-104 | Subtask | Medium | Done | CPG-79 | Approved Design | — |
| CPG-105 | Subtask | Medium | Done | CPG-79 | Frontend | — |
| CPG-106 | Subtask | Medium | Done | CPG-79 | Backend | — |
| CPG-107 | Task | Medium | Done | CPG-80 | Frontend | — |
| CPG-108 | Task | Medium | Done | CPG-80 | Backend | [#22](https://github.com/kemdav/Fides/pull/22) |
| CPG-109 | Task | Medium | Done | CPG-80 | Approved Design | — |
| CPG-110 | Subtask | Medium | Done | CPG-81 | Frontend | — |
| CPG-111 | Subtask | Medium | Done | CPG-81 | Backend | — |
| CPG-112 | Subtask | Medium | Done | CPG-81 | Approved Design | — |
| CPG-113 | Subtask | Medium | Done | CPG-82 | Frontend | — |
| CPG-114 | Subtask | Medium | Done | CPG-82 | Backend | — |
| CPG-115 | Task | Medium | Done | CPG-82 | Approved Design | — |
| CPG-116 | Subtask | Medium | Done | CPG-83 | Frontend | [#73](https://github.com/kemdav/Fides/pull/73) |
| CPG-117 | Subtask | Medium | Done | CPG-83 | Backend | [#83](https://github.com/kemdav/Fides/pull/83) |
| CPG-118 | Subtask | Medium | Done | CPG-83 | Approved Design | — |
| CPG-119 | Subtask | Medium | Done | CPG-84 | Frontend | — |
| CPG-120 | Subtask | Medium | Done | CPG-84 | Backend | — |
| CPG-121 | Subtask | Medium | Done | CPG-84 | Approved Design | — |
| CPG-122 | Subtask | Medium | Done | CPG-85 | Frontend | — |
| CPG-123 | Subtask | Medium | Done | CPG-85 | Backend | — |
| CPG-124 | Subtask | Medium | Done | CPG-85 | Approved Design | — |
| CPG-125 | Subtask | Medium | Done | CPG-86 | Frontend | — |
| CPG-126 | Subtask | Medium | Done | CPG-86 | Backend | [#72](https://github.com/kemdav/Fides/pull/72) |
| CPG-127 | Subtask | Medium | Done | CPG-86 | Approved Design | — |
| CPG-128 | Subtask | Medium | Done | CPG-87 | Frontend | — |
| CPG-129 | Subtask | Medium | Done | CPG-87 | Backend | — |
| CPG-130 | Subtask | Medium | Done | CPG-87 | Approved Design | — |
| CPG-131 | Subtask | Medium | Done | CPG-88 | Frontend | [#62](https://github.com/kemdav/Fides/pull/62) |
| CPG-132 | Subtask | Medium | Done | CPG-88 | Backend | — |
| CPG-133 | Subtask | Medium | Done | CPG-88 | Approved Design | — |
| CPG-134 | Task | Medium | Done | CPG-89 | Frontend | [#10](https://github.com/kemdav/Fides/pull/10), [#35](https://github.com/kemdav/Fides/pull/35) |
| CPG-135 | Subtask | Medium | Done | CPG-89 | Backend | — |
| CPG-136 | Task | Medium | Done | CPG-89 | Approved Design | — |
| CPG-137 | Task | Medium | Done | CPG-90 | Frontend | — |
| CPG-138 | Subtask | Medium | Done | CPG-90 | Backend | [#47](https://github.com/kemdav/Fides/pull/47) |
| CPG-139 | Task | Medium | Done | CPG-90 | Approved Design | — |
| CPG-140 | Task | Medium | Done | CPG-91 | Frontend | — |
| CPG-141 | Subtask | Medium | Done | CPG-91 | Backend | — |
| CPG-142 | Task | Medium | Done | CPG-91 | Approved Design | — |
| CPG-143 | Task | Medium | Done | CPG-92 | Frontend | [#16](https://github.com/kemdav/Fides/pull/16) |
| CPG-144 | Task | Medium | Done | CPG-92 | Backend | [#21](https://github.com/kemdav/Fides/pull/21) |
| CPG-145 | Task | Medium | Done | CPG-92 | Approved Design | — |
| CPG-146 | Task | Medium | Done | CPG-93 | Frontend | — |
| CPG-147 | Subtask | Medium | Done | CPG-93 | Backend | — |
| CPG-148 | Task | Medium | Done | CPG-93 | Approved Design | — |
| CPG-149 | Task | Medium | Done | CPG-94 | Frontend | — |
| CPG-150 | Task | Medium | Done | CPG-94 | Backend | — |
| CPG-151 | Task | Medium | Done | CPG-94 | Approved Design | — |
| CPG-152 | Task | Medium | Done | CPG-95 | Frontend | — |
| CPG-153 | Task | Medium | Done | CPG-95 | Backend | — |
| CPG-154 | Subtask | Medium | Done | CPG-95 | Approved Design | — |
| CPG-155 | Task | Medium | Done | CPG-96 | Frontend | — |
| CPG-156 | Task | Medium | Done | CPG-96 | Backend | — |
| CPG-157 | Task | Medium | Done | CPG-96 | Approved Design | — |
| CPG-158 | Subtask | Medium | Done | CPG-97 | Frontend | — |
| CPG-159 | Subtask | Medium | Done | CPG-97 | Backend | — |
| CPG-160 | Subtask | Medium | Done | CPG-97 | Approved Design | — |
| CPG-161 | Subtask | Medium | Done | CPG-98 | Frontend | — |
| CPG-162 | Subtask | Medium | Done | CPG-98 | Backend | — |
| CPG-163 | Subtask | Medium | Done | CPG-98 | Approved Design | — |
| CPG-164 | Task | Medium | Done | CPG-99 | Frontend | — |
| CPG-165 | Task | Medium | Done | CPG-99 | Backend | — |
| CPG-166 | Task | Medium | Done | CPG-99 | Approved Design | — |
| CPG-167 | Task | Medium | Done | CPG-100 | Frontend | — |
| CPG-168 | Task | Medium | Done | CPG-100 | Backend | — |
| CPG-169 | Task | Medium | Done | CPG-100 | Approved Design | — |
| CPG-170 | Subtask | Medium | Done | CPG-101 | Frontend | — |
| CPG-171 | Subtask | Medium | Done | CPG-101 | Backend | — |
| CPG-172 | Subtask | Medium | Done | CPG-101 | Approved Design | — |
| CPG-173 | Task | Medium | Done | CPG-102 | Frontend | — |
| CPG-174 | Task | Medium | Done | CPG-102 | Backend | — |
| CPG-175 | Subtask | Medium | Done | CPG-102 | Approved Design | — |
| CPG-176 | Subtask | Medium | Done | CPG-103 | Frontend | — |
| CPG-177 | Subtask | Medium | Done | CPG-103 | Backend | — |
| CPG-178 | Subtask | Medium | Done | CPG-103 | Approved Design | — |
| CPG-179 | Task | Medium | Done | CPG-67 | Database Schema | [#4](https://github.com/kemdav/Fides/pull/4) |
| CPG-180 | Subtask | Medium | Done | CPG-179 | Tenant Branding & Settings | — |
| CPG-181 | Subtask | Medium | Done | CPG-179 | Catalog | — |
| CPG-182 | Subtask | Medium | Done | CPG-179 | Staff, availability & resources | — |
| CPG-183 | Subtask | Medium | Done | CPG-179 | Appointments, QR passes & notifications | — |
| CPG-184 | Subtask | Medium | Done | CPG-179 | Customers, notes & reviews | — |
| CPG-185 | Subtask | Medium | Done | CPG-179 | Walk-ins & waitlist | — |
| CPG-186 | Subtask | Medium | Done | CPG-179 | Payments | — |
| CPG-187 | Subtask | Medium | Done | CPG-179 | Booking rules on tenant_settings | — |
| CPG-188 | Subtask | Medium | Done | CPG-179 | Admin, verification & subscriptions | — |
| CPG-189 | Task | Medium | Done | CPG-67 | [MAN-DAS] Onboarding | [#39](https://github.com/kemdav/Fides/pull/39) |
| CPG-190 | Subtask | Medium | Done | CPG-189 | Approved Design | — |
| CPG-191 | Subtask | Medium | Done | CPG-189 | Frontend | — |
| CPG-192 | Subtask | Medium | Done | CPG-189 | Backend | — |
| CPG-193 | Task | Medium | Done | CPG-67 | [MAN-DAS] Calendar & Appointment Oversight | — |
| CPG-194 | Subtask | Medium | Done | CPG-193 | Approved Design | — |
| CPG-195 | Subtask | Medium | Done | CPG-193 | Frontend | — |
| CPG-196 | Subtask | Medium | Done | CPG-193 | Backend | [#26](https://github.com/kemdav/Fides/pull/26) |
| CPG-197 | Task | Medium | Done | CPG-67 | [Authentication] Login Pages | [#17](https://github.com/kemdav/Fides/pull/17) |
| CPG-198 | Subtask | Medium | Done | CPG-197 | Approved Design | — |
| CPG-199 | Subtask | Medium | Done | CPG-197 | Service Provider Login | — |
| CPG-200 | Subtask | Medium | Done | CPG-197 | Provider User Login | — |
| CPG-201 | Subtask | Medium | Done | CPG-197 | Fides Admin Login | — |
| CPG-202 | Task | Medium | Done | CPG-67 | [Booking Portal] Service | [#44](https://github.com/kemdav/Fides/pull/44) |
| CPG-203 | Subtask | Medium | Done | CPG-202 | Approved Design | — |
| CPG-204 | Subtask | Medium | Done | CPG-202 | Frontend | [#38](https://github.com/kemdav/Fides/pull/38), [#63](https://github.com/kemdav/Fides/pull/63) |
| CPG-205 | Subtask | Medium | Done | CPG-202 | Backend | — |
| CPG-206 | Task | Medium | Done | — | [MAN-DAS] Onboarding - Website Settings | [#36](https://github.com/kemdav/Fides/pull/36), [#37](https://github.com/kemdav/Fides/pull/37), [#69](https://github.com/kemdav/Fides/pull/69) |
| CPG-207 | Subtask | Medium | Done | CPG-206 | Approved Design | — |
| CPG-208 | Subtask | Medium | Done | CPG-206 | Frontend | — |
| CPG-209 | Subtask | Medium | Done | CPG-206 | Backend | — |
| CPG-210 | Task | Medium | Done | — | [PROV-WEB]  Customer Authentication, Registration & Account Access | [#45](https://github.com/kemdav/Fides/pull/45), [#76](https://github.com/kemdav/Fides/pull/76), [#82](https://github.com/kemdav/Fides/pull/82) |
| CPG-211 | Subtask | Medium | Done | CPG-210 | Approved Design | — |
| CPG-212 | Subtask | Medium | Done | CPG-210 | Frontend | [#45](https://github.com/kemdav/Fides/pull/45), [#46](https://github.com/kemdav/Fides/pull/46) |
| CPG-213 | Subtask | Medium | Done | CPG-210 | Backend | — |
| CPG-214 | Task | Medium | Done | — | [Database] Reconcile & Update Production Supabase Schema and Migration History | — |
| CPG-215 | Task | Medium | Done | CPG-67 | [MAN-DAS] Management Profile | [#55](https://github.com/kemdav/Fides/pull/55), [#82](https://github.com/kemdav/Fides/pull/82) |
| CPG-216 | Subtask | Medium | Done | CPG-215 | Approved Design | — |
| CPG-217 | Subtask | Medium | Done | CPG-215 | Frontend | — |
| CPG-218 | Subtask | Medium | Done | CPG-215 | Backend | — |
| CPG-219 | Task | High | Done | CPG-67 | [ADM-POR] Platform Overview Dashboard | — |
| CPG-220 | Task | High | Done | CPG-67 | [ADM-POR] Admin Activity & Audit Log Viewer | [#56](https://github.com/kemdav/Fides/pull/56) |
| CPG-221 | Task | High | Done | CPG-67 | [ADM-POR] Admin Portal Logout Flow | [#56](https://github.com/kemdav/Fides/pull/56) |
| CPG-222 | Task | High | Done | CPG-67 | [ADM-POR] Bank-Transfer Subscription Payment Review Queue | [#56](https://github.com/kemdav/Fides/pull/56) |
| CPG-223 | Task | High | Done | CPG-67 | [Database] Unify Split Subscription Schema (subscription_plans vs subscription_tiers) | [#52](https://github.com/kemdav/Fides/pull/52) |
| CPG-224 | Task | High | Done | CPG-67 | [MAN-DAS] Customer Inquiries Inbox & Merchant Alerts | [#50](https://github.com/kemdav/Fides/pull/50), [#68](https://github.com/kemdav/Fides/pull/68) |
| CPG-225 | Task | High | Done | CPG-67 | [MAN-DAS] Merchant & Staff In-App Notifications Center | [#48](https://github.com/kemdav/Fides/pull/48), [#49](https://github.com/kemdav/Fides/pull/49) |
| CPG-226 | Task | High | Done | CPG-67 | [MAN-DAS] Service Categories CRUD & Service Photo Upload | [#61](https://github.com/kemdav/Fides/pull/61) |
| CPG-227 | Task | High | Done | CPG-67 | [MAN-DAS] Packages & Service Add-ons in Scheduling & Storefront | [#64](https://github.com/kemdav/Fides/pull/64) |
| CPG-228 | Task | High | Done | CPG-67 | [MAN-DAS] Booking Rules Enforcement in Scheduling Flows | [#53](https://github.com/kemdav/Fides/pull/53), [#54](https://github.com/kemdav/Fides/pull/54) |
| CPG-229 | Task | High | Done | CPG-67 | [PROV-WEB] Storefront Publish Gate, Dynamic Content & Sub-page SEO | [#65](https://github.com/kemdav/Fides/pull/65) |
| CPG-230 | Task | High | Done | CPG-67 | [Platform] Automated Transactional Appointment Emails & Reminders | — |
| CPG-231 | Task | Low | Done | CPG-67 | [PROV-WEB] Customer Reviews & Ratings (Submission, Moderation & Display) | [#58](https://github.com/kemdav/Fides/pull/58) |
| CPG-232 | Task | Low | Done | CPG-67 | [MAN-DAS] Progressive Business Verification in Settings | [#60](https://github.com/kemdav/Fides/pull/60) |
| CPG-233 | Task | Low | Done | CPG-67 | [Platform] Applicant Document Resubmission Portal | [#79](https://github.com/kemdav/Fides/pull/79) |
| CPG-234 | Task | Low | Done | CPG-67 | [MAN-DAS] Multi-Branch & Multi-Location Management | — |
| CPG-235 | Task | Low | Done | CPG-67 | [MAN-DAS] Customer Notes Edit/Delete & DPA Data Export / Erasure | [#86](https://github.com/kemdav/Fides/pull/86) |
| CPG-236 | Task | Low | Done | CPG-67 | [Platform] Subdomain Routing Rewrite & Custom Domain Resolution | [#87](https://github.com/kemdav/Fides/pull/87) |
| CPG-237 | Task | Low | Done | CPG-67 | [Platform] Automated Subscription Lifecycle Jobs & Runtime Entitlement Enforcement | [#80](https://github.com/kemdav/Fides/pull/80) |
| CPG-238 | Task | Low | Todo (Nice to Have) | CPG-67 | [Platform] Online Payment Gateway Integration | — |
| CPG-239 | Task | Low | Done | CPG-67 | [Platform] Legal, Help & Sitemap Completeness | [#84](https://github.com/kemdav/Fides/pull/84) |
| CPG-240 | Task | Low | Done | CPG-67 | [Engineering] CI/CD Pipeline, Automated RLS Security Tests & E2E Suite | [#91](https://github.com/kemdav/Fides/pull/91) |
| CPG-241 | Task | Low | Done | CPG-67 | [Engineering] Production Observability, Structured Logging & ADMIN_ACCOUNTS Guard | [#88](https://github.com/kemdav/Fides/pull/88) |
| CPG-242 | Task | Low | Done | CPG-67 | [Engineering] Remove Unauthenticated Demo Route & Finish Type / Validation Hygiene | [#93](https://github.com/kemdav/Fides/pull/93) |
| CPG-243 | Subtask | High | Done | CPG-222 | Approved Design | — |
| CPG-244 | Subtask | High | In Review | CPG-222 | Frontend | — |
| CPG-245 | Subtask | High | In Review | CPG-222 | Backend | — |
| CPG-246 | Subtask | High | Done | CPG-224 | Approved Design | — |
| CPG-247 | Subtask | High | Done | CPG-224 | Frontend | — |
| CPG-248 | Subtask | High | Done | CPG-224 | Backend | — |
| CPG-249 | Subtask | High | Done | CPG-225 | Approved Design | — |
| CPG-250 | Subtask | High | Done | CPG-225 | Frontend | — |
| CPG-251 | Subtask | High | Done | CPG-225 | Backend | — |
| CPG-252 | Task | High | In Review | CPG-67 | [Database] Push Latest Migrations to Production & Verify Runtime | — |
| CPG-253 | Subtask | Low | Done | CPG-231 | Approved Design | — |
| CPG-254 | Subtask | Low | Done | CPG-231 | Frontend | — |
| CPG-255 | Subtask | Low | Done | CPG-231 | Backend | — |
| CPG-256 | Subtask | Low | Done | CPG-232 | Approved Design | — |
| CPG-257 | Subtask | Low | Done | CPG-232 | Frontend | — |
| CPG-258 | Subtask | Low | Done | CPG-232 | Backend | — |
| CPG-259 | Subtask | Low | Done | CPG-233 | Approved Design | — |
| CPG-260 | Subtask | Low | Done | CPG-233 | Frontend | — |
| CPG-261 | Subtask | Low | Done | CPG-233 | Backend | — |
| CPG-262 | Subtask | Low | Done | CPG-234 | Approved Design | — |
| CPG-263 | Subtask | Low | Done | CPG-234 | Frontend | — |
| CPG-264 | Subtask | Low | Done | CPG-234 | Backend | — |
| CPG-265 | Subtask | Low | Todo (Nice to Have) | CPG-238 | Approved Design | — |
| CPG-266 | Subtask | Low | Todo (Nice to Have) | CPG-238 | Frontend | — |
| CPG-267 | Subtask | Low | Todo (Nice to Have) | CPG-238 | Backend | — |
| CPG-268 | Subtask | Low | Done | CPG-239 | Approved Design | — |
| CPG-269 | Subtask | Low | Done | CPG-239 | Frontend | — |
| CPG-270 | Subtask | Low | Done | CPG-239 | Backend | — |
| CPG-271 | Task | Medium | Done | CPG-67 | [PROV-WEB] Customer Receipts Page | [#81](https://github.com/kemdav/Fides/pull/81) |
| CPG-272 | Subtask | Medium | Done | CPG-271 | Approved Design | — |
| CPG-273 | Subtask | Medium | Done | CPG-271 | Frontend | — |
| CPG-274 | Subtask | Medium | Done | CPG-271 | Backend | [#85](https://github.com/kemdav/Fides/pull/85) |
| CPG-275 | Task | Medium | Done | CPG-67 | [Platform] Interactive In-App Guided Tutorial (Merchant Dashboard & Customer Storefront) | [#92](https://github.com/kemdav/Fides/pull/92) |
| CPG-276 | Subtask | Medium | Done | CPG-275 | Approved Design | — |
| CPG-277 | Subtask | Medium | Done | CPG-275 | Frontend | — |
| CPG-278 | Subtask | Medium | Done | CPG-275 | Backend | [#90](https://github.com/kemdav/Fides/pull/90) |
| CPG-279 | Task | High | In Review | — | [Customer Portal] Wire Customer Overview cancel booking to database action | [#95](https://github.com/kemdav/Fides/pull/95) |
| CPG-280 | Task | High | In Review | — | [Customer Portal] Fix Customer Overview View Pass QR code to use real appointment ID | [#96](https://github.com/kemdav/Fides/pull/96) |
| CPG-281 | Task | High | In Review | — | [Customer Portal] Enable My Bookings redirect for all tenants (remove bella-vita guard) | [#98](https://github.com/kemdav/Fides/pull/98) |
| CPG-282 | Task | High | In Review | — | [Auth] Wire /[slug]/forgot-password to real password reset flow | [#99](https://github.com/kemdav/Fides/pull/99) |
| CPG-283 | Task | High | To Do (To be Approved) | — | [Storefront] Connect AI Concierge drawer to backend actions (or scope out for v1.0) | [#103](https://github.com/kemdav/Fides/pull/103) |
| CPG-284 | Task | High | To Do (To be Approved) | — | [Merchant Dashboard] Wire Merchant Reviews page to live Supabase actions (F19) | [#102](https://github.com/kemdav/Fides/pull/102) |
| CPG-285 | Task | High | In Review | — | [Security] Remove prod-backup-20261126.sql from repo root and close S1/S10/S12 audit blockers | [#97](https://github.com/kemdav/Fides/pull/97) |
| CPG-286 | Task | High | In Review | — | [Release] Finalize Technical Release Dossier, live URL/monitoring proof, and demo accounts | [#100](https://github.com/kemdav/Fides/pull/100) |
