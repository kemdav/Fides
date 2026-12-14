import type { AvailableDayDto, BookingErrorCode, TimeSlotDto } from "../../lib/booking/dtos.ts";
import type { ErrorCode } from "../../lib/result.ts";
import type {
  ConciergeBookingDraftView,
  ConciergeBranchView,
  ConciergeBusinessView,
  ConciergeDraftSnapshot,
  ConciergeDraftStateView,
  ConciergeMessageView,
  ConciergeOptionView,
  ConciergeServiceView,
  ConciergeStaffView,
  ConciergeTurnResultView,
} from "./types.ts";

const DAYS_OFFERED = 6;
const SLOTS_OFFERED = 8;

const BOOK_OPTION: ConciergeOptionView = { kind: "reply", id: "book", label: "Book an appointment" };
const SERVICES_OPTION: ConciergeOptionView = { kind: "reply", id: "services", label: "Services & prices" };
const HOURS_OPTION: ConciergeOptionView = { kind: "reply", id: "hours", label: "Opening hours" };
const LOCATION_OPTION: ConciergeOptionView = { kind: "reply", id: "location", label: "Location & contact" };

const WEEKDAY_PATTERNS: readonly RegExp[] = [
  /\bsun(day)?\b/,
  /\bmon(day)?\b/,
  /\btue(s|sday)?\b/,
  /\bwed(nesday)?\b/,
  /\bthu(r|rs|rsday)?\b/,
  /\bfri(day)?\b/,
  /\bsat(urday)?\b/,
];

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"] as const;
const ISO_DATE_PATTERN = /\b(\d{4}-\d{2}-\d{2})\b/;
const MONTH_FIRST_PATTERN = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* (\d{1,2})(?:st|nd|rd|th)?\b/;
const DAY_FIRST_PATTERN = /\b(\d{1,2})(?:st|nd|rd|th)? (?:of )?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/;

const IGNORED_WORDS = new Set([
  "and", "the", "with", "for", "full", "service", "services", "treatment", "treatments", "session", "package",
]);

const CANCEL_PATTERN = /\b(cancel|cancellation|reschedule|rebook|move my|change my (booking|appointment))\b/;
const AFFIRM_PATTERN = /^(yes|yep|yeah|yup|sure|ok|okay|confirm|book it|sounds good|perfect|great|correct|go ahead|lets do it)( please| thanks| thank you)?$/;
const NEGATE_PATTERN = /^(no|nope|nah|not yet|wait)\b/;
const KEEP_PATTERN = /^(keep|never ?mind|leave it|go back)\b/;
const EDIT_PATTERN = /^(please )?(edit|change|((can i|i want to|id like to) (edit|change)))( (it|that|something|details|the details|my details|booking|my booking|the booking|my appointment))?( please)?$/;
const CHANGE_PATTERN = /\b(change|different|another|other|switch|instead)\b/;
const BOOK_PATTERN = /\b(book|booking|appointment|appt|schedule|reserve|reservation|slots?|availability|available)\b/;
const PRICE_PATTERN = /\b(prices?|pricing|costs?|how much|rates?|fees?)\b/;
const SERVICES_PATTERN = /\b(services?|treatments?|offer|offers|do you do|what do you have|menu|list)\b/;
const HOURS_PATTERN = /\b(hours?|open|opening|close|closing|closed|when are you)\b/;
const LOCATION_PATTERN = /\b(where|address|location|located|directions|find you|get there|parking|map)\b/;
const CONTACT_PATTERN = /\b(phone|call|number|contact|email|e mail|reach|talk to|speak to|human|person|someone)\b/;
const THANKS_PATTERN = /\b(thanks|thank you|thank u|thx|ty|cheers|salamat)\b/;
const BYE_PATTERN = /\b(bye|goodbye|see you|see ya|thats all|nothing else|im done)\b/;
const GREETING_PATTERN = /^(hi|hello|hey|hiya|howdy|greetings|good (morning|afternoon|evening))\b/;
const ABOUT_PATTERN = /\b(about (you|the (salon|business|team|place|shop))|who are you|tell me about (you|yourselves)|your story)\b/;
const HELP_PATTERN = /\b(help|what can you do|what do you do|options)\b/;

export type ConciergeEvaluationContext = {
  business: ConciergeBusinessView;
  services: readonly ConciergeServiceView[];
  staff: readonly ConciergeStaffView[];
  branches: readonly ConciergeBranchView[];
  canBookOnline: boolean;
  todayDateKey: string;
  days: readonly AvailableDayDto[];
  draft: ConciergeDraftStateView;
};

export type TimeMatchResult =
  | { kind: "slot"; slot: TimeSlotDto }
  | { kind: "near"; asked: string; slots: TimeSlotDto[] }
  | { kind: "period"; asked: string; slots: TimeSlotDto[] };

// ---------------------------------------------------------------- formatting

export function formatConciergePrice(priceCents: number): string {
  const safe = Math.max(0, Math.round(priceCents));
  const hasCentavos = safe % 100 !== 0;
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: hasCentavos ? 2 : 0,
    maximumFractionDigits: hasCentavos ? 2 : 0,
  }).format(safe / 100);
}

export function formatConciergeDateLabel(dateKey: string): string {
  const parsed = new Date(`${dateKey}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return dateKey;
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(parsed);
}

export function formatConciergeTimeLabel(iso: string, timeZone: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone,
    }).format(parsed);
  } catch {
    return iso;
  }
}

export function formatConciergeDateFromIso(iso: string, timeZone: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      timeZone,
    }).format(parsed);
  } catch {
    return iso;
  }
}

export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/['’‘]/g, "")
    .replace(/[^a-z0-9: -]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function errorCodeToHttpStatus(code: ErrorCode): number {
  switch (code) {
    case "UNAUTHENTICATED":
      return 401;
    case "FORBIDDEN":
      return 403;
    case "NOT_FOUND":
      return 404;
    case "VALIDATION":
      return 422;
    case "CONFLICT":
    case "INVALID_STATE":
      return 409;
    case "RATE_LIMITED":
      return 429;
    case "INTERNAL":
      return 500;
  }
}

export function mapBookingErrorCode(code: BookingErrorCode): ErrorCode {
  switch (code) {
    case "VALIDATION_ERROR":
      return "VALIDATION";
    case "NOT_FOUND":
      return "NOT_FOUND";
    case "CONFLICT":
      return "CONFLICT";
    case "RATE_LIMITED":
      return "RATE_LIMITED";
    case "UNAVAILABLE":
      return "INVALID_STATE";
    case "INTERNAL_ERROR":
      return "INTERNAL";
  }
}

// ---------------------------------------------------------------- options

export function mainMenuOptions(business: ConciergeBusinessView, canBookOnline: boolean, exclude?: string): ConciergeOptionView[] {
  const options: ConciergeOptionView[] = [];
  if (canBookOnline) options.push(BOOK_OPTION);
  options.push(SERVICES_OPTION);
  if (business.showHours) options.push(HOURS_OPTION);
  if (business.address || business.phone || business.email) options.push(LOCATION_OPTION);
  return options.filter((option) => option.id !== exclude);
}

export function serviceOption(service: ConciergeServiceView): ConciergeOptionView {
  return {
    kind: "reply",
    id: `service:${service.id}`,
    label: service.name,
    detail: `${service.duration} · ${service.price}`,
  };
}

export function dateOption(dateKey: string): ConciergeOptionView {
  return {
    kind: "reply",
    id: `date:${dateKey}`,
    label: formatConciergeDateLabel(dateKey),
  };
}

export function slotOption(slot: TimeSlotDto): ConciergeOptionView {
  return {
    kind: "reply",
    id: `time:${slot.startsAt}`,
    label: slot.startTimeLabel,
  };
}

export function contactOptions(business: ConciergeBusinessView): ConciergeOptionView[] {
  const options: ConciergeOptionView[] = [];
  if (business.phone) {
    options.push({ kind: "link", id: "call", label: "Call us", href: `tel:${business.phone.replace(/[^\d+]/g, "")}` });
  }
  if (business.address) {
    options.push({
      kind: "link",
      id: "directions",
      label: "Get directions",
      href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(business.address)}`,
      external: true,
    });
  }
  options.push({ kind: "link", id: "contact", label: "Contact page", href: business.contactHref });
  return options;
}

// ---------------------------------------------------------------- matching helpers

function stem(word: string): string {
  return word.length > 3 && word.endsWith("s") && !word.endsWith("ss") ? word.slice(0, -1) : word;
}

function keywords(text: string): string[] {
  return normalizeText(text)
    .split(" ")
    .filter((word) => word.length > 2 && !IGNORED_WORDS.has(word))
    .map(stem);
}

export function matchConciergeServices(
  text: string,
  services: readonly ConciergeServiceView[]
): ConciergeServiceView[] {
  const normalized = normalizeText(text);
  const words = new Set(normalized.split(" ").map(stem));
  let best = 0;
  let matches: ConciergeServiceView[] = [];
  for (const service of services) {
    const name = normalizeText(service.name);
    const score =
      (name && normalized.includes(name) ? 10 : 0) +
      keywords(service.name).filter((word) => words.has(word)).length * 2 +
      keywords(service.category).filter((word) => words.has(word)).length;
    if (score === 0) continue;
    if (score > best) {
      best = score;
      matches = [service];
    } else if (score === best) {
      matches.push(service);
    }
  }
  return matches;
}

/** match a staff member explicitly named in a customer message (full name preferred; unique first name fallback) */
export function matchConciergeStaff(
  text: string,
  staff: readonly ConciergeStaffView[]
): ConciergeStaffView | undefined {
  const normalized = normalizeText(text);
  if (!normalized) return undefined;
  const fullMatches = staff.filter((member) => {
    const full = normalizeText(member.fullName);
    return full.length > 0 && normalized.includes(full);
  });
  if (fullMatches.length === 1) return fullMatches[0];
  if (fullMatches.length > 1) return undefined;

  const words = new Set(normalized.split(" ").filter((word) => word.length > 2));
  const firstNameMatches = staff.filter((member) => {
    const first = normalizeText(member.fullName).split(" ")[0] ?? "";
    return first.length > 2 && words.has(first);
  });
  return firstNameMatches.length === 1 ? firstNameMatches[0] : undefined;
}

function addDaysUtc(dateKey: string, delta: number): string {
  const parsed = new Date(`${dateKey}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return dateKey;
  parsed.setUTCDate(parsed.getUTCDate() + delta);
  const year = parsed.getUTCFullYear();
  const month = String(parsed.getUTCMonth() + 1).padStart(2, "0");
  const day = String(parsed.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function weekdayOfDateKey(dateKey: string): number {
  return new Date(`${dateKey}T00:00:00Z`).getUTCDay();
}

export function extractDateKey(text: string, todayDateKey: string): string | null {
  const normalized = normalizeText(text);
  const isoMatch = ISO_DATE_PATTERN.exec(normalized);
  if (isoMatch?.[1]) return isoMatch[1];

  if (/\b(today|tonight)\b/.test(normalized)) return todayDateKey;
  if (/\b(tomorrow|tomorow|tmrw|tmr)\b/.test(normalized)) return addDaysUtc(todayDateKey, 1);

  const monthFirst = MONTH_FIRST_PATTERN.exec(normalized);
  const dayFirst = DAY_FIRST_PATTERN.exec(normalized);
  const monthName = monthFirst?.[1] ?? dayFirst?.[2];
  const dayNumber = Number(monthFirst?.[2] ?? dayFirst?.[1]);
  if (monthName && dayNumber) {
    const monthIndex = MONTHS.indexOf(monthName as (typeof MONTHS)[number]);
    const todayYear = Number(todayDateKey.slice(0, 4));
    if (monthIndex !== -1 && todayYear) {
      let candidate = new Date(Date.UTC(todayYear, monthIndex, dayNumber));
      if (candidate.getUTCMonth() === monthIndex) {
        const key = (d: Date) =>
          `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
        let formatted = key(candidate);
        if (formatted < todayDateKey) {
          candidate = new Date(Date.UTC(todayYear + 1, monthIndex, dayNumber));
          formatted = key(candidate);
        }
        return formatted;
      }
    }
  }

  const weekday = WEEKDAY_PATTERNS.findIndex((pattern) => pattern.test(normalized));
  if (weekday !== -1) {
    const currentWeekday = weekdayOfDateKey(todayDateKey);
    const offset = (weekday - currentWeekday + 7) % 7 || 7;
    return addDaysUtc(todayDateKey, offset);
  }
  return null;
}

function labelMinutes(label: string): number {
  const match = /(\d{1,2}):(\d{2})\s*(AM|PM)/i.exec(label);
  if (!match) return -1;
  const hour = Number(match[1]) % 12;
  const meridiem = (match[3] ?? "").toUpperCase();
  return (meridiem === "PM" ? hour + 12 : hour) * 60 + Number(match[2]);
}

function formatMinutes(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  const minute = String(minutes % 60).padStart(2, "0");
  return `${hour % 12 === 0 ? 12 : hour % 12}:${minute} ${hour < 12 ? "AM" : "PM"}`;
}

export function matchTimePreference(
  text: string,
  openSlots: readonly TimeSlotDto[],
  allowBareHour = false
): TimeMatchResult | null {
  if (openSlots.length === 0) return null;
  const value = text
    .toLowerCase()
    .replace(/\b([ap])\.?\s?m\b\.?/g, "$1m")
    .replace(/(\d)\.(\d)/g, "$1:$2");

  const byMinutes = openSlots
    .map((slot) => ({ slot, mins: labelMinutes(slot.startTimeLabel) }))
    .filter((entry) => entry.mins >= 0);

  const pickPeriod = (asked: string, test: (mins: number) => boolean): TimeMatchResult => ({
    kind: "period",
    asked,
    slots: byMinutes.filter((entry) => test(entry.mins)).map((entry) => entry.slot).slice(0, SLOTS_OFFERED),
  });

  if (/\b(noon|midday)\b/.test(value)) return nearestSlotResult(720, "at noon", byMinutes);
  if (/\bmorning\b/.test(value)) return pickPeriod("in the morning", (mins) => mins < 720);
  if (/\bafternoon\b/.test(value)) return pickPeriod("in the afternoon", (mins) => mins >= 720 && mins < 1020);
  if (/\b(evening|after work)\b/.test(value)) return pickPeriod("in the evening", (mins) => mins >= 960);

  const first = openSlots[0];
  const last = openSlots[openSlots.length - 1];
  if (first && /\b(earliest|first (slot|time|one|available))\b/.test(value)) return { kind: "slot", slot: first };
  if (last && /\b(latest|last (slot|time|one|available))\b/.test(value)) return { kind: "slot", slot: last };

  for (const match of value.matchAll(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/g)) {
    const meridiem = match[3];
    if (!meridiem && !match[2] && !allowBareHour) continue;
    let hour = Number(match[1]);
    const minute = Number(match[2] ?? 0);
    if (minute > 59 || hour > 23 || (meridiem && hour > 12)) continue;
    if (meridiem === "pm" && hour < 12) hour += 12;
    else if (meridiem === "am" && hour === 12) hour = 0;
    else if (!meridiem && hour >= 1 && hour <= 7) hour += 12;
    const mins = hour * 60 + minute;
    return nearestSlotResult(mins, formatMinutes(mins), byMinutes);
  }
  return null;
}

function nearestSlotResult(
  targetMinutes: number,
  asked: string,
  slots: readonly { slot: TimeSlotDto; mins: number }[]
): TimeMatchResult {
  const exact = slots.find((entry) => entry.mins === targetMinutes);
  if (exact) return { kind: "slot", slot: exact.slot };
  const nearest = [...slots]
    .sort((a, b) => Math.abs(a.mins - targetMinutes) - Math.abs(b.mins - targetMinutes))
    .slice(0, 3)
    .sort((a, b) => a.mins - b.mins)
    .map((entry) => entry.slot);
  return { kind: "near", asked, slots: nearest };
}

// ---------------------------------------------------------------- availability helpers

export function getOpenDays(days: readonly AvailableDayDto[], excludeDateKey?: string): AvailableDayDto[] {
  return days
    .filter((day) => day.hasAvailability && day.date !== excludeDateKey)
    .slice(0, DAYS_OFFERED);
}

export function getOpenSlotsForDate(days: readonly AvailableDayDto[], dateKey: string): TimeSlotDto[] {
  const day = days.find((item) => item.date === dateKey);
  if (!day) return [];
  return day.slots.filter((slot) => slot.available);
}

export function buildBookingDraftView(
  ctx: Pick<ConciergeEvaluationContext, "business" | "services" | "staff" | "branches">,
  snapshot: ConciergeDraftSnapshot,
  slot: TimeSlotDto,
  assignedStaffId?: string | null
): ConciergeBookingDraftView | null {
  const service = ctx.services.find((item) => item.id === snapshot.serviceId);
  if (!service) return null;

  const effectiveStaffId =
    assignedStaffId ??
    (snapshot.staffId && snapshot.staffId !== "any" ? snapshot.staffId : slot.availableStaffIds[0] ?? null);
  const staffMember = effectiveStaffId
    ? ctx.staff.find((member) => member.id === effectiveStaffId)
    : undefined;
  const branch = snapshot.branchId
    ? ctx.branches.find((item) => item.id === snapshot.branchId)
    : ctx.branches.length === 1
      ? ctx.branches[0]
      : undefined;

  return {
    service,
    dateKey: snapshot.dateKey,
    dateLabel: formatConciergeDateLabel(snapshot.dateKey),
    startsAt: slot.startsAt,
    endsAt: slot.endsAt,
    time: slot.startTimeLabel,
    staffId: staffMember?.id ?? null,
    staffName: staffMember?.fullName ?? "Any available staff member",
    branchId: branch?.id ?? null,
    branchName: branch?.name ?? null,
    totalDurationMinutes: service.durationMinutes,
    totalPriceCents: service.priceCents,
    totalPrice: service.price,
    timezone: ctx.business.timezone,
  };
}

function findMatchingSlot(days: readonly AvailableDayDto[], dateKey: string, startsAt: string): TimeSlotDto | undefined {
  return getOpenSlotsForDate(days, dateKey).find((slot) => slot.startsAt === startsAt);
}

function snapshotFromDraft(draft: ConciergeDraftStateView): ConciergeDraftSnapshot | undefined {
  if (draft.serviceId && draft.dateKey && draft.startsAt) {
    return {
      serviceId: draft.serviceId,
      staffId: draft.staffId,
      branchId: draft.branchId,
      dateKey: draft.dateKey,
      startsAt: draft.startsAt,
    };
  }
  return draft.previous;
}

// ---------------------------------------------------------------- standard messages

export function buildConciergeGreeting(
  business: ConciergeBusinessView,
  canBookOnline: boolean
): ConciergeMessageView {
  const skills = [
    canBookOnline ? "book an appointment for you" : null,
    "share our services and prices",
    business.showHours ? "tell you when we’re open" : null,
    "help you find us",
  ].filter((skill): skill is string => skill !== null);
  const list =
    skills.length > 1
      ? `${skills.slice(0, -1).join(", ")} and ${skills[skills.length - 1] ?? ""}`
      : (skills[0] ?? "answer your questions");
  return {
    role: "assistant",
    text: `Hi there! I’m the ${business.name} concierge. I can ${list}. What can I do for you today?`,
    options: mainMenuOptions(business, canBookOnline),
  };
}

export function bookingPausedMessage(business: ConciergeBusinessView): ConciergeMessageView {
  return {
    role: "assistant",
    text: `Online booking for ${business.name} is paused for this month. Please contact the team directly and they’ll be happy to schedule your visit.`,
    options: contactOptions(business),
  };
}

export function servicesMessage(
  services: readonly ConciergeServiceView[],
  business: ConciergeBusinessView,
  canBookOnline: boolean
): ConciergeMessageView {
  if (services.length === 0) {
    return {
      role: "assistant",
      text: "Our service list is being updated. Please check back soon, or get in touch and we’ll help.",
      options: contactOptions(business),
    };
  }
  return {
    role: "assistant",
    text: canBookOnline
      ? "Here’s what you can book online. Tap a service to see real-time availability, or ask me about any of them."
      : "Here are our available services. Online booking is currently paused, so please contact us to reserve.",
    options: canBookOnline ? services.map(serviceOption) : contactOptions(business),
  };
}

export function serviceDetailMessage(
  service: ConciergeServiceView,
  business: ConciergeBusinessView,
  canBookOnline: boolean
): ConciergeMessageView {
  const description = service.description ? ` ${service.description}` : "";
  return {
    role: "assistant",
    text: `${service.name} (${service.category}) takes ${service.duration} and costs ${service.price}.${description}${canBookOnline ? " Would you like to book it?" : ""}`,
    options: canBookOnline
      ? [
          { kind: "reply", id: `service:${service.id}`, label: `Book ${service.name}` },
          { ...SERVICES_OPTION, label: "See all services" },
        ]
      : contactOptions(business),
  };
}

export function hoursMessage(business: ConciergeBusinessView, canBookOnline: boolean): ConciergeMessageView {
  if (!business.showHours) {
    return {
      role: "assistant",
      text: `Our hours can vary, so please contact ${business.name} directly to check when we’re open.`,
      options: contactOptions(business),
    };
  }
  const rows = [
    business.hours.monFri ? `• Mon–Fri: ${business.hours.monFri}` : null,
    business.hours.sat ? `• Saturday: ${business.hours.sat}` : null,
    business.hours.sun ? `• Sunday: ${business.hours.sun}` : null,
  ].filter((row): row is string => row !== null);

  if (rows.length === 0) {
    return {
      role: "assistant",
      text: "Our opening hours aren’t listed yet. Please contact us to check availability.",
      options: contactOptions(business),
    };
  }
  return {
    role: "assistant",
    text: `Here are our opening hours:\n${rows.join("\n")}`,
    options: canBookOnline ? [BOOK_OPTION] : contactOptions(business),
  };
}

export function contactMessage(
  business: ConciergeBusinessView,
  focus: "location" | "contact"
): ConciergeMessageView {
  const address = business.address ? `You’ll find us at ${business.address}.` : null;
  const reach = [
    business.phone ? `call us on ${business.phone}` : null,
    business.email ? `email ${business.email}` : null,
  ].filter((part): part is string => part !== null);
  const reachLine = reach.length > 0 ? `You can ${reach.join(" or ")}.` : null;
  const lines = (focus === "location" ? [address, reachLine] : [reachLine, address]).filter(
    (line): line is string => line !== null
  );
  return {
    role: "assistant",
    text: lines.length > 0 ? lines.join(" ") : "You’ll find all our contact details on our contact page.",
    options: contactOptions(business),
  };
}

export function aboutMessage(business: ConciergeBusinessView, canBookOnline: boolean): ConciergeMessageView {
  const about = business.about?.trim();
  const short = about && about.length > 280 ? `${about.slice(0, 280).replace(/\s+\S*$/, "")}…` : about;
  return {
    role: "assistant",
    text: short
      ? `${short}\n\nWould you like to see our services?`
      : `${business.name} would love to look after you. Would you like to see our services?`,
    options: canBookOnline ? [SERVICES_OPTION, BOOK_OPTION] : [SERVICES_OPTION],
  };
}

export function cancelMessage(business: ConciergeBusinessView): ConciergeMessageView {
  const policy = business.cancellationPolicyNotes ? ` Policy: ${business.cancellationPolicyNotes}` : "";
  const how = business.phone ? `call us on ${business.phone}` : "get in touch";
  return {
    role: "assistant",
    text: `To cancel or reschedule an existing appointment, use the Manage Booking link in your confirmation email, visit My Bookings, or ${how}.${policy}`,
    options: contactOptions(business),
  };
}

// ---------------------------------------------------------------- booking flow steps

export function promptForService(
  ctx: ConciergeEvaluationContext,
  text = "Which service would you like to book?"
): ConciergeTurnResultView {
  if (!ctx.canBookOnline) {
    return { source: "deterministic", draft: {}, message: bookingPausedMessage(ctx.business) };
  }
  if (ctx.services.length === 0) {
    return {
      source: "deterministic",
      draft: {},
      message: {
        role: "assistant",
        text: "There are no services available to book online right now. Please contact us and we’ll help directly.",
        options: contactOptions(ctx.business),
      },
    };
  }
  return {
    source: "deterministic",
    draft: {},
    message: { role: "assistant", text, options: ctx.services.map(serviceOption) },
  };
}

export function promptForDate(
  ctx: ConciergeEvaluationContext,
  service: ConciergeServiceView,
  nextDraft: ConciergeDraftStateView,
  customText?: string
): ConciergeTurnResultView {
  const openDays = getOpenDays(ctx.days, nextDraft.previous?.dateKey);
  if (openDays.length === 0) {
    return {
      source: "deterministic",
      draft: nextDraft,
      message: {
        role: "assistant",
        text: `There are no open times for ${service.name} in the next two weeks. Please contact ${ctx.business.name} directly or choose another service.`,
        options: [...contactOptions(ctx.business), BOOK_OPTION],
      },
    };
  }
  const keepOpt: ConciergeOptionView[] = nextDraft.previous
    ? [{ kind: "reply", id: "keep", label: `Keep ${formatConciergeDateLabel(nextDraft.previous.dateKey)}` }]
    : [];
  return {
    source: "deterministic",
    draft: nextDraft,
    message: {
      role: "assistant",
      text:
        customText ??
        `Great choice! ${service.name} takes ${service.duration} and costs ${service.price}. Which open day works for you?`,
      options: [...openDays.map((d) => dateOption(d.date)), ...keepOpt],
    },
  };
}

export function promptForTime(
  ctx: ConciergeEvaluationContext,
  service: ConciergeServiceView,
  dateKey: string,
  nextDraft: ConciergeDraftStateView,
  customText?: string
): ConciergeTurnResultView {
  const openSlots = getOpenSlotsForDate(ctx.days, dateKey);
  const label = formatConciergeDateLabel(dateKey);
  if (openSlots.length === 0) {
    return promptForDate(
      ctx,
      service,
      { ...nextDraft, dateKey: undefined, startsAt: undefined },
      `There are no open times left on ${label}. Here are the next open days:`
    );
  }
  const shown = openSlots.slice(0, SLOTS_OFFERED).map(slotOption);
  const keepOpt: ConciergeOptionView[] = nextDraft.previous
    ? [{ kind: "reply", id: "keep", label: "Keep current time" }]
    : [];
  return {
    source: "deterministic",
    draft: { ...nextDraft, serviceId: service.id, dateKey, startsAt: undefined },
    message: {
      role: "assistant",
      text: customText ?? `Here are the available times for ${service.name} on ${label}:`,
      options: [...shown, ...keepOpt],
    },
  };
}

export function completeDraftTurn(
  ctx: ConciergeEvaluationContext,
  snapshot: ConciergeDraftSnapshot,
  slot: TimeSlotDto,
  previous?: ConciergeDraftSnapshot,
  customText?: string,
  openReview = Boolean(previous)
): ConciergeTurnResultView {
  const reviewDraft = buildBookingDraftView(ctx, snapshot, slot);
  if (!reviewDraft) return promptForService(ctx);
  const nextDraft: ConciergeDraftStateView = {
    serviceId: snapshot.serviceId,
    staffId: snapshot.staffId,
    branchId: snapshot.branchId,
    dateKey: snapshot.dateKey,
    startsAt: snapshot.startsAt,
  };
  const text =
    customText ??
    (previous
      ? `Updated! Here’s your booking for ${reviewDraft.service.name} on ${reviewDraft.dateLabel} at ${reviewDraft.time}.`
      : `Here’s your booking for ${reviewDraft.service.name} on ${reviewDraft.dateLabel} at ${reviewDraft.time}. Tap Review booking to confirm — nothing is booked until you confirm.`);

  return {
    source: "deterministic",
    draft: nextDraft,
    message: {
      role: "assistant",
      text,
      draft: reviewDraft,
      options: [{ kind: "reply", id: "edit", label: "Edit details" }],
    },
    ...(openReview ? { review: reviewDraft } : {}),
  };
}

export function promptEditDetails(
  ctx: ConciergeEvaluationContext,
  snapshot: ConciergeDraftSnapshot
): ConciergeTurnResultView {
  const service = ctx.services.find((item) => item.id === snapshot.serviceId);
  const slot = findMatchingSlot(ctx.days, snapshot.dateKey, snapshot.startsAt);
  const options: ConciergeOptionView[] = [
    { kind: "reply", id: "change:date", label: "Change day", detail: formatConciergeDateLabel(snapshot.dateKey) },
    { kind: "reply", id: "change:time", label: "Change time", detail: slot?.startTimeLabel ?? formatConciergeTimeLabel(snapshot.startsAt, ctx.business.timezone) },
  ];
  if (ctx.services.length > 1 && service) {
    options.unshift({ kind: "reply", id: "change:service", label: "Change service", detail: service.name });
  }
  options.push({ kind: "reply", id: "keep", label: "Keep it as is" });
  return {
    source: "deterministic",
    draft: { ...snapshot, previous: snapshot },
    message: {
      role: "assistant",
      text: "Sure! What would you like to change? I’ll keep everything else the same.",
      options,
    },
  };
}

export function handleChangeDetail(
  ctx: ConciergeEvaluationContext,
  field: string
): ConciergeTurnResultView {
  const previous = snapshotFromDraft(ctx.draft);
  const serviceId = ctx.draft.serviceId ?? previous?.serviceId;
  const service = serviceId ? ctx.services.find((item) => item.id === serviceId) : undefined;
  if (!service) return promptForService(ctx);

  if (field === "service") {
    const others = ctx.services.filter((item) => item.id !== service.id).map(serviceOption);
    const keepOpt: ConciergeOptionView[] = previous
      ? [{ kind: "reply", id: "keep", label: `Keep ${service.name}` }]
      : [];
    return {
      source: "deterministic",
      draft: { staffId: ctx.draft.staffId, branchId: ctx.draft.branchId, dateKey: ctx.draft.dateKey, startsAt: ctx.draft.startsAt, previous },
      message: {
        role: "assistant",
        text: "Which service would you like instead?",
        options: [...others, ...keepOpt],
      },
    };
  }

  if (field === "time" && (ctx.draft.dateKey ?? previous?.dateKey)) {
    const dateKey = ctx.draft.dateKey ?? previous?.dateKey ?? "";
    return promptForTime(ctx, service, dateKey, {
      serviceId: service.id,
      staffId: ctx.draft.staffId,
      branchId: ctx.draft.branchId,
      dateKey,
      previous,
    });
  }

  return promptForDate(
    ctx,
    service,
    { serviceId: service.id, staffId: ctx.draft.staffId, branchId: ctx.draft.branchId, previous },
    "Which open day would you prefer instead?"
  );
}

export function resolveTimeSelection(
  ctx: ConciergeEvaluationContext,
  service: ConciergeServiceView,
  dateKey: string,
  timeMatch: TimeMatchResult
): ConciergeTurnResultView {
  const previous = snapshotFromDraft(ctx.draft);
  if (timeMatch.kind === "slot") {
    return completeDraftTurn(
      ctx,
      {
        serviceId: service.id,
        staffId: ctx.draft.staffId,
        branchId: ctx.draft.branchId,
        dateKey,
        startsAt: timeMatch.slot.startsAt,
      },
      timeMatch.slot,
      previous
    );
  }

  const label = formatConciergeDateLabel(dateKey);
  const draft: ConciergeDraftStateView = {
    serviceId: service.id,
    staffId: ctx.draft.staffId,
    branchId: ctx.draft.branchId,
    dateKey,
    previous,
  };
  const allTimes: ConciergeOptionView = { kind: "reply", id: "change:time", label: "See all times" };
  if (timeMatch.slots.length === 0) {
    return promptForTime(
      ctx,
      service,
      dateKey,
      draft,
      `We don’t have any open times ${timeMatch.asked} on ${label}. Here are the available times:`
    );
  }
  const text =
    timeMatch.kind === "near"
      ? `${timeMatch.asked} isn’t available on ${label}, but these times are open:`
      : `Here are the open times ${timeMatch.asked} on ${label}:`;
  return {
    source: "deterministic",
    draft,
    message: {
      role: "assistant",
      text,
      options: [...timeMatch.slots.map(slotOption), allTimes],
    },
  };
}

// ---------------------------------------------------------------- deterministic resolver

export function resolveOptionTurn(
  optionId: string,
  ctx: ConciergeEvaluationContext
): ConciergeTurnResultView {
  if (optionId === "book") return promptForService(ctx);
  if (optionId === "services") {
    return {
      source: "deterministic",
      draft: ctx.draft,
      message: servicesMessage(ctx.services, ctx.business, ctx.canBookOnline),
    };
  }
  if (optionId === "hours") {
    return { source: "deterministic", draft: ctx.draft, message: hoursMessage(ctx.business, ctx.canBookOnline) };
  }
  if (optionId === "location") {
    return { source: "deterministic", draft: ctx.draft, message: contactMessage(ctx.business, "location") };
  }

  const sep = optionId.indexOf(":");
  const kind = sep === -1 ? optionId : optionId.slice(0, sep);
  const value = sep === -1 ? "" : optionId.slice(sep + 1);
  const previous = snapshotFromDraft(ctx.draft);

  if (kind === "edit" && previous) return promptEditDetails(ctx, previous);
  if (kind === "keep" && previous) {
    const slot = findMatchingSlot(ctx.days, previous.dateKey, previous.startsAt);
    if (slot) return completeDraftTurn(ctx, previous, slot, previous, "No problem, I’ve kept your booking as it was.", false);
    const service = ctx.services.find((item) => item.id === previous.serviceId);
    if (service) return promptForDate(ctx, service, { serviceId: service.id }, "That slot is no longer available. Please choose another open day:");
    return promptForService(ctx);
  }

  if (!ctx.canBookOnline) {
    return { source: "deterministic", draft: {}, message: bookingPausedMessage(ctx.business) };
  }

  if (kind === "service") {
    const service = ctx.services.find((item) => item.id === value);
    if (!service) return promptForService(ctx, "That service isn’t available right now. Which service would you like to book?");
    return promptForDate(ctx, service, {
      serviceId: service.id,
      staffId: ctx.draft.staffId,
      branchId: ctx.draft.branchId,
      previous: ctx.draft.previous,
    });
  }

  if (kind === "change") return handleChangeDetail(ctx, value);

  const activeService = ctx.services.find((item) => item.id === (ctx.draft.serviceId ?? previous?.serviceId));
  if (!activeService) return promptForService(ctx);

  if (kind === "date" && value) {
    return promptForTime(ctx, activeService, value, {
      serviceId: activeService.id,
      staffId: ctx.draft.staffId,
      branchId: ctx.draft.branchId,
      dateKey: value,
      previous,
    });
  }

  if (kind === "time" && value) {
    const dateKey = ctx.draft.dateKey ?? previous?.dateKey;
    if (!dateKey) return promptForDate(ctx, activeService, { serviceId: activeService.id });
    const slot = findMatchingSlot(ctx.days, dateKey, value);
    if (!slot) {
      return promptForTime(
        ctx,
        activeService,
        dateKey,
        { serviceId: activeService.id, staffId: ctx.draft.staffId, branchId: ctx.draft.branchId, dateKey, previous },
        "That time was just taken. Here are the currently open times:"
      );
    }
    return completeDraftTurn(
      ctx,
      {
        serviceId: activeService.id,
        staffId: ctx.draft.staffId,
        branchId: ctx.draft.branchId,
        dateKey,
        startsAt: slot.startsAt,
      },
      slot,
      previous
    );
  }

  return {
    source: "deterministic",
    draft: ctx.draft,
    message: buildConciergeGreeting(ctx.business, ctx.canBookOnline),
  };
}

export function resolveConciergeTurnDeterministic(
  message: string,
  ctx: ConciergeEvaluationContext,
  source: "deterministic" | "fallback" = "fallback"
): ConciergeTurnResultView {
  const result = evaluateDeterministicMessage(message, ctx);
  return { ...result, source };
}

function evaluateDeterministicMessage(
  input: string,
  ctx: ConciergeEvaluationContext
): ConciergeTurnResultView {
  const text = normalizeText(input);
  const previous = snapshotFromDraft(ctx.draft);
  const complete =
    ctx.draft.serviceId && ctx.draft.dateKey && ctx.draft.startsAt
      ? {
          serviceId: ctx.draft.serviceId,
          staffId: ctx.draft.staffId,
          branchId: ctx.draft.branchId,
          dateKey: ctx.draft.dateKey,
          startsAt: ctx.draft.startsAt,
        }
      : undefined;

  if (ctx.draft.previous && KEEP_PATTERN.test(text)) {
    return resolveOptionTurn("keep", ctx);
  }
  if (complete && AFFIRM_PATTERN.test(text)) {
    const slot = findMatchingSlot(ctx.days, complete.dateKey, complete.startsAt);
    if (slot) {
      return completeDraftTurn(
        ctx,
        complete,
        slot,
        undefined,
        "Opening your booking summary so you can review and confirm.",
        true
      );
    }
    const service = ctx.services.find((item) => item.id === complete.serviceId);
    if (service) {
      return promptForTime(ctx, service, complete.dateKey, { serviceId: service.id, dateKey: complete.dateKey }, "That time slot is no longer available. Please pick another time:");
    }
  }
  if (previous && (EDIT_PATTERN.test(text) || NEGATE_PATTERN.test(text))) {
    return promptEditDetails(ctx, previous);
  }
  if (CANCEL_PATTERN.test(text)) {
    return { source: "fallback", draft: ctx.draft, message: cancelMessage(ctx.business) };
  }

  const activeService = ctx.draft.serviceId
    ? ctx.services.find((item) => item.id === ctx.draft.serviceId)
    : undefined;
  const asksInfo = HOURS_PATTERN.test(text) || LOCATION_PATTERN.test(text) || CONTACT_PATTERN.test(text);

  if (activeService && !asksInfo && ctx.canBookOnline) {
    const dateKey = extractDateKey(input, ctx.todayDateKey);
    if (dateKey) {
      const openSlots = getOpenSlotsForDate(ctx.days, dateKey);
      const timeMatch = matchTimePreference(input, openSlots, false);
      if (timeMatch) return resolveTimeSelection(ctx, activeService, dateKey, timeMatch);
      return promptForTime(ctx, activeService, dateKey, { ...ctx.draft, serviceId: activeService.id, dateKey });
    }
    if (ctx.draft.dateKey) {
      const openSlots = getOpenSlotsForDate(ctx.days, ctx.draft.dateKey);
      const timeMatch = matchTimePreference(input, openSlots, !ctx.draft.startsAt);
      if (timeMatch) return resolveTimeSelection(ctx, activeService, ctx.draft.dateKey, timeMatch);
    }
  }

  if ((activeService || previous) && CHANGE_PATTERN.test(text)) {
    if (/\bservice\b/.test(text)) return handleChangeDetail(ctx, "service");
    if (/\btime\b/.test(text)) return handleChangeDetail(ctx, "time");
    if (/\b(day|date)\b/.test(text)) return handleChangeDetail(ctx, "date");
  }

  const matchedServices = matchConciergeServices(text, ctx.services);
  const wantsBooking = BOOK_PATTERN.test(text);
  const [singleMatch] = matchedServices;
  if (matchedServices.length === 1 && singleMatch) {
    if (!ctx.canBookOnline) {
      return { source: "fallback", draft: {}, message: serviceDetailMessage(singleMatch, ctx.business, false) };
    }
    const dateKey = extractDateKey(input, ctx.todayDateKey);
    if (dateKey) {
      const openSlots = getOpenSlotsForDate(ctx.days, dateKey);
      const timeMatch = matchTimePreference(input, openSlots, false);
      if (timeMatch) return resolveTimeSelection(ctx, singleMatch, dateKey, timeMatch);
      return promptForTime(ctx, singleMatch, dateKey, { serviceId: singleMatch.id, dateKey });
    }
    return wantsBooking
      ? promptForDate(ctx, singleMatch, { serviceId: singleMatch.id })
      : { source: "fallback", draft: ctx.draft, message: serviceDetailMessage(singleMatch, ctx.business, true) };
  }
  if (matchedServices.length > 1) {
    return {
      source: "fallback",
      draft: ctx.draft,
      message: {
        role: "assistant",
        text: wantsBooking
          ? "A few of our services match that. Which one would you like to book?"
          : "A few of our services match that. Which one did you mean?",
        options: matchedServices.map(serviceOption),
      },
    };
  }

  if (wantsBooking) return promptForService(ctx);
  if (PRICE_PATTERN.test(text) || SERVICES_PATTERN.test(text)) {
    return { source: "fallback", draft: ctx.draft, message: servicesMessage(ctx.services, ctx.business, ctx.canBookOnline) };
  }
  if (HOURS_PATTERN.test(text)) {
    return { source: "fallback", draft: ctx.draft, message: hoursMessage(ctx.business, ctx.canBookOnline) };
  }
  if (LOCATION_PATTERN.test(text)) {
    return { source: "fallback", draft: ctx.draft, message: contactMessage(ctx.business, "location") };
  }
  if (CONTACT_PATTERN.test(text)) {
    return { source: "fallback", draft: ctx.draft, message: contactMessage(ctx.business, "contact") };
  }
  if (ABOUT_PATTERN.test(text)) {
    return { source: "fallback", draft: ctx.draft, message: aboutMessage(ctx.business, ctx.canBookOnline) };
  }
  if (THANKS_PATTERN.test(text)) {
    return {
      source: "fallback",
      draft: ctx.draft,
      message: {
        role: "assistant",
        text: "You’re welcome! Anything else I can help with?",
        options: mainMenuOptions(ctx.business, ctx.canBookOnline),
      },
    };
  }
  if (BYE_PATTERN.test(text)) {
    return {
      source: "fallback",
      draft: ctx.draft,
      message: { role: "assistant", text: `Thanks for chatting with ${ctx.business.name}. Have a lovely day!` },
    };
  }
  if (GREETING_PATTERN.test(text)) {
    return {
      source: "fallback",
      draft: ctx.draft,
      message: {
        role: "assistant",
        text: "Hello! How can I help you today?",
        options: mainMenuOptions(ctx.business, ctx.canBookOnline),
      },
    };
  }
  if (HELP_PATTERN.test(text)) {
    return {
      source: "fallback",
      draft: ctx.draft,
      message: {
        role: "assistant",
        text: "Here’s what I can help with:\n• Booking an appointment\n• Services and prices\n• Opening hours\n• Finding us and getting in touch\nTap an option or type your question.",
        options: mainMenuOptions(ctx.business, ctx.canBookOnline),
      },
    };
  }

  const example = ctx.services[0] ? `“Book ${ctx.services[0].name} tomorrow”` : "“What are your opening hours?”";
  return {
    source: "fallback",
    draft: ctx.draft,
    message: {
      role: "assistant",
      text: `Sorry, I didn’t quite catch that. I can help with bookings, services and prices, opening hours, and finding us. Try something like ${example}.`,
      options: mainMenuOptions(ctx.business, ctx.canBookOnline),
    },
  };
}
