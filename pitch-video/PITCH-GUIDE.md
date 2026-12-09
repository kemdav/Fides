# Fides Pitch Video Production Pack

A complete, single-day production guide for Fides's **2:35 English investor pitch video**, built around your filming constraints: **1 actor + 1 smartphone** for customer scenes, and **100% screen capture** for the service provider side.

---

## Design Direction & Handoff Notes (Read First When Continuing in Antigravity)

If you open this project in Antigravity on another machine (e.g., macOS), follow these established design decisions for all Remotion clips in `pitch-video/src/`:

- **No AI-template chrome:** Never add top-left dot-pill eyebrow badges, bottom-left dark accent banners (`LowerThird` was removed), dark-glass neon glow blobs, dashed connector arrows, or gimmick badges (`"FIDES OS"`, `"Unanswered Queue"`, etc.).
- **Editorial Fides aesthetic:** Use Fides's warm palette (`#ffffeb` powder, `#fbf8f3` cream, `#ffffff` surfaces, `#c35000` burnt orange, `#09101d` ink, `#545d69` muted, `#ebeef2` hairline) paired with **Ovo** (display) and **Mulish** (body) loaded via `@remotion/google-fonts`.
- **Frame-driven motion only:** All animations use Remotion's `useCurrentFrame`, `useVideoConfig`, `spring`, and clamped `interpolate`. Use `MaskedLine` (`pitch-video/src/components/MaskedLine.tsx`) for upward typography reveals. Never use CSS transitions or `@keyframes`.
- **Centered touch indicators:** Always wrap the actual tapped UI element inside `<TapTarget tapFrame={...}>` (`pitch-video/src/components/TapTarget.tsx`) so button press scaling and the radial tap ripple stay dead-center on the target button. Never hardcode overlay `top`/`left` coordinates.
- **Balanced mobile layouts:** Keep `PhoneFrame` screens properly proportioned with realistic headers, scrollable content, and sticky bottom summary/action bars (avoid empty bottom voids).

### Continuing on MacBook
```bash
git fetch origin
git checkout pitch-video
cd pitch-video
npm install
npm run studio
```
Prompt for a fresh Antigravity chat on your MacBook:
> `Read @pitch-video/PITCH-GUIDE.md and the scenes in pitch-video/src/ — let's continue working on the Fides pitch video.`

---

## 1. Overview & Production Specs

| Spec | Target |
| :--- | :--- |
| **Target Runtime** | **2:35** (comfortably inside the 2–3 minute limit; ~355 spoken words at ~135–145 WPM) |
| **Aspect Ratio & Resolution** | **16:9 horizontal** (`1920 × 1080`, 30 fps) — optimized for classroom projection & investor decks |
| **Audience & Tone** | **Investor pitch framing** (market problem, live product proof, Philippine MSME wedge, multi-tenant SaaS scalability, recurring revenue) with crisp pacing and visual clarity for classmates and your professor |
| **Language** | **English** (clear recorded voiceover + burnt-in subtitles for classroom audibility) |
| **Filming Constraint Solved** | **Customer side:** 1 actor + 1 smartphone in a well-lit room, desk, or café (~30–45 min shoot).<br>**Service provider side:** **Zero shop filming** — delivered entirely through desktop screen recordings of the live **Bella Vita Studio** merchant dashboard and a split-screen phone-to-dashboard handoff. |

---

## 2. Full Timecoded Script (Voiceover + Visuals + On-Screen Text)

| Time | Beat & Visual / Camera | Voiceover (Word-for-Word) | On-Screen Text / Callouts |
| :--- | :--- | :--- | :--- |
| **0:00 – 0:25** | **Beat 1: Hook & Problem**<br>Live-action medium & over-the-shoulder shots of the actor on a couch or desk trying to book a haircut on their phone—typing a message, sighing, checking the screen again with no reply. Intercut with `Clip01-ProblemChaos`. | *"Picture trying to book a haircut today. You message a salon on social media… wait hours for a reply… and hope your slot isn't double-booked. For customers, it's frustrating. For thousands of local salons, spas, and clinics across the Philippines, managing DMs, walk-ins, and paper logbooks means lost bookings and hours of manual work every week."* | Headline & chat thread:<br>• `"Booking a haircut shouldn't feel like this."`<br>• `Seen · 2h ago`<br>• `Studio Front Desk · Missed call` |
| **0:25 – 0:42** | **Beat 2: Introducing Fides**<br>Crisp `Clip02-FidesReveal` + optional desktop screen recording of the Fides landing page (`/`) hero (`A smarter way to manage and grow your business`) and fox mascot, transitioning cleanly into a branded storefront. | *"Meet Fides—a multi-tenant SaaS platform built for local service businesses. In minutes, any business gets its own branded booking website and one unified dashboard to run their entire operation—with zero app downloads for customers."* | Clean editorial hero:<br>**Fides** — *"A smarter way to manage and grow your business."* |
| **0:42 – 1:25** | **Beat 3: Customer Experience (Filmed on Phone + `Clip03-MobileBookingShowcase`)**<br>Alternate naturally between filmed phone-in-hand / over-the-shoulder shots of the actor tapping their phone and `Clip03-MobileBookingShowcase` showing **Bella Vita Studio** (`/bella-vita` → `/bella-vita/book`):<br>1. Branded storefront hero (*"A little time for yourself."*) & *Signature haircut* (`₱650 · 45 min`).<br>2. Step 2 **Specialist**: selecting *Marco Reyes — Senior Stylist*.<br>3. Step 3 **Live Slots**: picking `2:00 PM`.<br>4. Step 4 **Review & Confirm**: confirmation state appears. | *"Here's what the experience looks like for a customer. They open a business's Fides-powered site—like Bella Vita Studio—right from their phone browser. They browse services with clear prices and durations, pick a Signature Haircut, choose their preferred stylist, and see only real-time available slots—calculated automatically from staff shifts, breaks, and existing bookings. One tap to review and confirm, and they're booked in under sixty seconds. No back-and-forth messages, no waiting for someone to check a notebook, and no double bookings."* | Minimal step rail:<br>`01 Pick Service` → `02 Choose Specialist` → `03 Live Slots` → `04 Confirmed` |
| **1:25 – 2:05** | **Beat 4: The Provider Side — 100% Screen / Motion Demo (Zero Shop Filming)**<br>**Signature Transition (1:25–1:43):** `Clip04-PhoneToDashboardHandoff` — phone confirmation on the left updates `/bella-vita/dashboard/appointments` live on the right (`5 → 6` bookings, `₱9,850 → ₱10,500`).<br>Followed by `Clip05-DashboardFeatureTour` (or live screen captures):<br>• **01 / 04:** Online & walk-ins, one schedule (`/bella-vita/dashboard/walk-ins`)<br>• **02 / 04:** Shifts, breaks & commissions (`/bella-vita/dashboard/staff`)<br>• **03 / 04:** One engine, every business brand (`/bella-vita/dashboard/settings/website`)<br>• **04 / 04:** Sales & BIR-ready reports (`/bella-vita/dashboard/reports`) | *"And the moment a customer taps confirm, that appointment lands directly in the business's Fides dashboard. Online bookings and walk-in visits run through one scheduling engine, keeping every chair and staff member synced in real time. Owners manage staff shifts, commissions, and customer profiles in one place, customize their website colors and branding without writing a line of code, and generate organized sales and BIR-ready reports—turning messy daily records into structured business data."* | Chapter titles:<br>• `Online & walk-ins, one schedule.`<br>• `Shifts, breaks & commissions.`<br>• `One engine, every business brand.`<br>• `Sales & BIR-ready reports.` |
| **2:05 – 2:25** | **Beat 5: Investor Case — Scalability, Wedge & Revenue Model**<br>`Clip06-InvestorScalePricing` highlighting Fides's tiers (**Basic ₱499/mo**, **Business ₱1,499/mo**, **Enterprise ₱2,999/mo**) and clean architectural footnote. | *"From a business perspective, Fides is built to scale efficiently. One multi-tenant codebase with database-enforced tenant isolation serves every business on the platform. We monetize through predictable monthly subscriptions—starting at just four hundred ninety-nine pesos for Basic, up to Enterprise—making modern operations software accessible to growing Philippine MSMEs."* | Pricing cards:<br>`Basic ₱499` · `Business ₱1,499` · `Enterprise ₱2,999 /mo`<br>Footnote: `Multi-tenant architecture · Database-enforced isolation · Predictable monthly SaaS revenue` |
| **2:25 – 2:40** | **Beat 6: Closing & Call to Action**<br>Quick live-action callback of the actor smiling, locking their phone, and setting it down effortlessly. Fade to `Clip07-EndCard`. | *"Effortless booking for customers. Organized growth for local businesses. We're Fides—a smarter way to manage and grow your business. Built on trust. Ready to scale."* | End Card:<br>**Fides**<br>*"A smarter way to manage and grow your business."* |

---

## 3. Live-Action Filming Shot List (30–45 Minute Single-Person Shoot)

You only need **1 actor**, **1 smartphone** (plus a second phone or tripod/stack of books to film with), and **natural window light** at a desk, couch, or café table.

### Filming Ground Rules
- **Shoot horizontal (16:9)** for every live-action clip so it fills the classroom projector without black bars.
- **Set the prop phone brightness to ~65–75%** to prevent screen glare or camera blowout.
- **Turn on Do Not Disturb** on the prop phone so no personal notifications interrupt takes.
- **Roll 2–3 extra seconds** before and after each action so transitions and cuts stay clean.
- **How to load the app on the prop phone:** Open your deployed/staging URL in the phone browser, or run `npm run dev` on your laptop and open your laptop's local network IP on the same Wi-Fi. Pair those live hand shots with `Clip03-MobileBookingShowcase` whenever the viewer needs to read UI text.

### The 7 Shots

| Shot | Framing & Angle | Action to Film | Duration Needed | Lighting / Tip |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **Medium shot** (actor seated on couch or desk, slight side angle) | Actor types a message on their phone, looks annoyed waiting, checks the clock/screen, and sighs. | 8–10 sec | Sit beside a window for soft side lighting; keep the background tidy. |
| **2** | **Tight close-up** on phone & thumbs (shallow angle) | Actor taps around an empty chat thread / shakes head slightly (problem beat). | 5–6 sec | Angle the screen slightly away from the window to avoid harsh reflections. |
| **3** | **Over-the-shoulder** looking down at the phone | Actor opens **Bella Vita Studio** (`/bella-vita`) on mobile browser and taps **Book**. | 6–8 sec | Frame the actor's shoulder softly on one side so the phone screen sits clearly in focus. |
| **4** | **Clean hand-on-phone close-up** | Actor scrolls services and taps **Signature haircut** (`₱650 · 45 min`). | 6–8 sec | Hold hands steady against the table or lap to avoid shaky motion. |
| **5** | **Side-angle finger tap** | Actor selects **Marco Reyes** and taps an available date/time slot. | 6–8 sec | Keep taps deliberate and unhurried so cuts align cleanly with voiceover. |
| **6** | **Tight confirmation tap** | Actor taps to confirm the booking; confirmation screen appears on the phone. | 6–8 sec | Keep rolling 3 seconds after confirmation for the match-cut into `Clip04`. |
| **7** | **Medium reaction shot** (closing callback) | Actor smiles, locks the phone, and sets it calmly on the table or picks up their bag/coffee. | 6–8 sec | Warm, relaxed expression — directly contrasts Shot 1's frustration. |

---

## 4. Optional Live Screen-Recording Reference (Exact Fides Routes & Demo Setup)

If you want to mix real browser screen recordings with the Remotion clips:

1. **Start the local app** (skip if using a hosted staging URL):
   ```bash
   docker compose up -d redis
   supabase start
   supabase db reset
   npm run dev
   ```
2. **Seeded Demo Accounts (`supabase/seed.sql`):**
   - **Public Storefront:** `/bella-vita` and `/bella-vita/book`
   - **Merchant Login:** `/login` → Email: `owner@bellavita.com` / Password: `Password123!` (redirects to `/bella-vita/dashboard`)
3. **Key Routes:**
   - Landing & Pricing: `/`
   - Dashboard Overview: `/bella-vita/dashboard`
   - Appointments: `/bella-vita/dashboard/appointments`
   - Walk-ins: `/bella-vita/dashboard/walk-ins`
   - Staff & Availability: `/bella-vita/dashboard/staff`, `/bella-vita/dashboard/availability`
   - Website Branding: `/bella-vita/dashboard/settings/website`
   - Customers & Reports: `/bella-vita/dashboard/customers`, `/bella-vita/dashboard/reports`

---

## 5. Editing, Audio & Classroom Screening Checklist

### Voiceover Recording
- Record in a quiet room (closet or bedroom with curtains/pillows helps dampen echo) using a USB mic or smartphone voice memo held ~15 cm away at a slight angle.
- Speak **10% slower and crisper** than normal conversation, pausing for a half-beat between sentences so you can trim cleanly.
- Record **beat by beat** (Beats 1 through 6 separately) so any stumble only requires re-recording 20 seconds instead of the whole pitch.

### Music & Sound Design
- Use one clean, upbeat instrumental track (light modern SaaS / soft corporate lo-fi without lyrics).
- Duck background music down to **`-20 dB` to `-24 dB`** beneath the voiceover so every word stays effortless to hear in a classroom.
- Add a subtle UI tap / soft confirmation chime right at **1:25** during the phone-to-dashboard handoff.

### Export & Pre-Class Check
- **Format:** `.mp4` (H.264 video, `1920 × 1080`, `30 fps`, AAC audio at `192 kbps`).
- **Length check:** Verify final timeline sits between **2:20 and 2:45** (safely inside the 2–3 minute ceiling).
- **Classroom test:** Copy the final `.mp4` onto a USB drive (and keep a cloud/local backup) and test audio + video playback on the room projector before presenting.

---

## 6. Remotion Creative Clips Reference (`pitch-video/`)

All 7 creative motion-graphics clips and the combined preview reel live in `pitch-video/` at **1920 × 1080, 30 fps**:

| Composition ID | Duration | Use in Edit |
| :--- | :--- | :--- |
| `Clip01-ProblemChaos` | 15s (450f) | Editorial problem headline, realistic DM thread & missed-call pill |
| `Clip02-FidesReveal` | 15s (450f) | Kinetic hero reveal with floating fox mascot |
| `Clip03-MobileBookingShowcase` | 20s (600f) | 4-step Bella Vita Studio mobile booking walkthrough with centered `TapTarget` ripples |
| `Clip04-PhoneToDashboardHandoff` | 18s (540f) | Split-screen phone confirmation syncing live into the appointments dashboard |
| `Clip05-DashboardFeatureTour` | 24s (720f) | Walk-ins, staff commissions, 3-brand storefront morph & BIR-ready reports |
| `Clip06-InvestorScalePricing` | 18s (540f) | Basic ₱499 / Business ₱1,499 / Enterprise ₱2,999 + architectural footnote |
| `Clip07-EndCard` | 10s (300f) | Branded closing bumper |
| `FidesPitchMaster` | 1:57 (3510f) | All 7 clips stitched with transitions |

### Quick Commands
```bash
cd pitch-video
npm run studio        # open visual preview in Remotion Studio
npm run render:all    # export all 7 standalone clips to pitch-video/out/
npm run render:master # export combined FidesPitchMaster.mp4
```
