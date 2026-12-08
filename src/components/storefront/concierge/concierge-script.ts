// scripted replies so the drawer can be built and reviewed front-end only.
// todo(ai-concierge): replace with the concierge service once the backend
// exists; keep the same message/option/reply shapes so the ui does not change.
import type {
  ConciergeBookingDraft,
  ConciergeBusinessInfo,
  ConciergeDraftState,
  ConciergeMessage,
  ConciergeOption,
  ConciergeService,
} from "./concierge-types";

export const TIME_SLOTS: readonly string[] = ["9:00 AM", "10:30 AM", "1:00 PM", "2:30 PM", "4:00 PM"];
const DAYS_OFFERED = 5;

export type ConciergeContext = {
  business: ConciergeBusinessInfo;
  services: ConciergeService[];
  draft: ConciergeDraftState;
};

/** what the drawer should do next; every field is optional */
export type ConciergeReply = {
  message?: ConciergeMessage;
  /** replaces the booking in progress */
  draft?: ConciergeDraftState;
  /** open the confirmation modal for this booking */
  review?: ConciergeBookingDraft;
};

// ---------------------------------------------------------------- formatting

const timeFormat = new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" });
const dayFormat = new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric" });
const weekdayFormat = new Intl.DateTimeFormat("en", { weekday: "long" });

/** "2:45 PM"; only call in the browser (event handlers, timers) */
export function formatMessageTime(date: Date): string {
  return timeFormat.format(date);
}

let messageCount = 0;
export function messageId(): string {
  messageCount += 1;
  return `m${messageCount}`;
}

/** random wording; only used in handlers, never during render */
function pick(first: string, ...rest: string[]): string {
  const all = [first, ...rest];
  return all[Math.floor(Math.random() * all.length)] ?? first;
}

function assistant(text: string, extra: Pick<ConciergeMessage, "options" | "draft"> = {}): ConciergeMessage {
  return { id: messageId(), role: "assistant", text, ...extra };
}

/** lowercase words only, so "What's the price?!" becomes "whats the price" */
function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/['’‘]/g, "")
    .replace(/[^a-z0-9: ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// ---------------------------------------------------------------- options

const BOOK_OPTION: ConciergeOption = { kind: "reply", id: "book", label: "Book an appointment" };
const SERVICES_OPTION: ConciergeOption = { kind: "reply", id: "services", label: "Services & prices" };
const HOURS_OPTION: ConciergeOption = { kind: "reply", id: "hours", label: "Opening hours" };
const FIND_US_OPTION: ConciergeOption = { kind: "reply", id: "location", label: "Location & contact" };

function mainOptions(business: ConciergeBusinessInfo, exclude?: string): ConciergeOption[] {
  const options = [BOOK_OPTION, SERVICES_OPTION];
  if (business.showHours) options.push(HOURS_OPTION);
  if (business.address || business.phone || business.email) options.push(FIND_US_OPTION);
  return options.filter((option) => option.id !== exclude);
}

function serviceOption(service: ConciergeService): ConciergeOption {
  return {
    kind: "reply",
    id: `service:${service.id}`,
    label: service.name,
    detail: `${service.duration} · ${service.price}`,
  };
}

function timeOption(slot: string): ConciergeOption {
  return { kind: "reply", id: `time:${slot}`, label: slot };
}

function contactOptions(business: ConciergeBusinessInfo): ConciergeOption[] {
  const options: ConciergeOption[] = [];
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

// ---------------------------------------------------------------- days and times

type DayMatch = { date: Date; /** "today", "tomorrow", "on Friday" */ label: string; isToday: boolean };

type TimeMatch =
  | { kind: "slot"; slot: string }
  | { kind: "near"; asked: string; slots: string[] }
  | { kind: "period"; asked: string; slots: string[] };

const WEEKDAY_PATTERNS: readonly RegExp[] = [
  /\bsun(day)?\b/,
  /\bmon(day)?\b/,
  /\btue(s|sday)?\b/,
  /\bwed(nesday)?\b/,
  /\bthu(r|rs|rsday)?\b/,
  /\bfri(day)?\b/,
  /\bsat(urday)?\b/,
];
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH_FIRST = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* (\d{1,2})(?:st|nd|rd|th)?\b/;
const DAY_FIRST = /\b(\d{1,2})(?:st|nd|rd|th)? (?:of )?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/;

function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** reads "today", "tomorrow", "friday", "dec 12" or "12th of december" */
function findDay(text: string, now: Date): DayMatch | null {
  const today = addDays(now, 0);
  if (/\b(today|tonight)\b/.test(text)) return { date: today, label: "today", isToday: true };
  if (/\b(tomorrow|tomorow|tmrw|tmr)\b/.test(text)) {
    return { date: addDays(today, 1), label: "tomorrow", isToday: false };
  }

  const monthFirst = MONTH_FIRST.exec(text);
  const dayFirst = DAY_FIRST.exec(text);
  const monthName = monthFirst?.[1] ?? dayFirst?.[2];
  const dayNumber = Number(monthFirst?.[2] ?? dayFirst?.[1]);
  if (monthName && dayNumber) {
    const month = MONTHS.indexOf(monthName);
    let date = new Date(today.getFullYear(), month, dayNumber);
    if (date.getMonth() === month) {
      if (date < today) date = new Date(today.getFullYear() + 1, month, dayNumber);
      const isToday = date.getTime() === today.getTime();
      return { date, label: isToday ? "today" : `on ${dayFormat.format(date)}`, isToday };
    }
  }

  const weekday = WEEKDAY_PATTERNS.findIndex((pattern) => pattern.test(text));
  if (weekday !== -1) {
    // "monday" said on a monday means next week; same-day booking is not offered
    const offset = (weekday - today.getDay() + 7) % 7 || 7;
    const date = addDays(today, offset);
    return { date, label: `on ${weekdayFormat.format(date)}`, isToday: false };
  }
  return null;
}

function hoursFor(business: ConciergeBusinessInfo, date: Date): string | null {
  const day = date.getDay();
  const value = day === 0 ? business.hours.sun : day === 6 ? business.hours.sat : business.hours.monFri;
  return value ?? null;
}

function isClosed(business: ConciergeBusinessInfo, date: Date): boolean {
  return /closed/i.test(hoursFor(business, date) ?? "");
}

/** the next open days, starting tomorrow */
function nextOpenDays(business: ConciergeBusinessInfo, now: Date, count: number): Date[] {
  const days: Date[] = [];
  for (let offset = 1; offset <= 21 && days.length < count; offset += 1) {
    const date = addDays(now, offset);
    if (!isClosed(business, date)) days.push(date);
  }
  return days;
}

function slotMinutes(slot: string): number {
  const match = /(\d{1,2}):(\d{2}) (AM|PM)/.exec(slot);
  if (!match) return 0;
  const hour = Number(match[1]) % 12;
  return (match[3] === "PM" ? hour + 12 : hour) * 60 + Number(match[2]);
}

function formatMinutes(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  const minute = String(minutes % 60).padStart(2, "0");
  return `${hour % 12 === 0 ? 12 : hour % 12}:${minute} ${hour < 12 ? "AM" : "PM"}`;
}

function nearestSlots(minutes: number, asked: string): TimeMatch {
  const exact = TIME_SLOTS.find((slot) => slotMinutes(slot) === minutes);
  if (exact) return { kind: "slot", slot: exact };
  const slots = [...TIME_SLOTS]
    .sort((a, b) => Math.abs(slotMinutes(a) - minutes) - Math.abs(slotMinutes(b) - minutes))
    .slice(0, 2)
    .sort((a, b) => slotMinutes(a) - slotMinutes(b));
  return { kind: "near", asked, slots };
}

/**
 * reads "2pm", "2:30", "10.30 am", "noon", "morning", "earliest".
 * bare numbers ("2") only count when we just asked for a time.
 */
function findTime(text: string, allowBare: boolean): TimeMatch | null {
  const value = text
    .toLowerCase()
    .replace(/\b([ap])\.?\s?m\b\.?/g, "$1m")
    .replace(/(\d)\.(\d)/g, "$1:$2");
  const period = (asked: string, test: (minutes: number) => boolean): TimeMatch => ({
    kind: "period",
    asked,
    slots: TIME_SLOTS.filter((slot) => test(slotMinutes(slot))),
  });

  if (/\b(noon|midday)\b/.test(value)) return nearestSlots(720, "at noon");
  if (/\bmorning\b/.test(value)) return period("in the morning", (minutes) => minutes < 720);
  if (/\bafternoon\b/.test(value)) return period("in the afternoon", (minutes) => minutes >= 720 && minutes < 1020);
  if (/\b(evening|after work)\b/.test(value)) return period("in the evening", (minutes) => minutes >= 960);
  const first = TIME_SLOTS[0];
  const last = TIME_SLOTS[TIME_SLOTS.length - 1];
  if (first && /\b(earliest|first (slot|time|one|available))\b/.test(value)) return { kind: "slot", slot: first };
  if (last && /\b(latest|last (slot|time|one|available))\b/.test(value)) return { kind: "slot", slot: last };

  for (const match of value.matchAll(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/g)) {
    const meridiem = match[3];
    if (!meridiem && !match[2] && !allowBare) continue;
    let hour = Number(match[1]);
    const minute = Number(match[2] ?? 0);
    if (minute > 59 || hour > 23 || (meridiem && hour > 12)) continue;
    if (meridiem === "pm" && hour < 12) hour += 12;
    else if (meridiem === "am" && hour === 12) hour = 0;
    // without am/pm, 1–7 is read as afternoon since we are closed at night
    else if (!meridiem && hour >= 1 && hour <= 7) hour += 12;
    const minutes = hour * 60 + minute;
    return nearestSlots(minutes, formatMinutes(minutes));
  }
  return null;
}

// ---------------------------------------------------------------- services

const IGNORED_WORDS = new Set([
  "and", "the", "with", "for", "full", "service", "services", "treatment", "treatments", "session", "package",
]);

function stem(word: string): string {
  return word.length > 3 && word.endsWith("s") && !word.endsWith("ss") ? word.slice(0, -1) : word;
}

function keywords(text: string): string[] {
  return normalize(text)
    .split(" ")
    .filter((word) => word.length > 2 && !IGNORED_WORDS.has(word))
    .map(stem);
}

/** services named in the text; several when the text is ambiguous ("hair") */
function matchServices(text: string, services: ConciergeService[]): ConciergeService[] {
  const words = new Set(text.split(" ").map(stem));
  let best = 0;
  let matches: ConciergeService[] = [];
  for (const service of services) {
    const name = normalize(service.name);
    const score =
      (name && text.includes(name) ? 10 : 0) +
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

function completeDraft(draft: Partial<ConciergeBookingDraft>): ConciergeBookingDraft | null {
  const { service, dateLabel, time } = draft;
  return service && dateLabel && time ? { service, dateLabel, time } : null;
}

// ---------------------------------------------------------------- messages

export function greeting(business: ConciergeBusinessInfo): ConciergeMessage {
  const skills = [
    "book an appointment for you",
    "share our services and prices",
    business.showHours ? "tell you when we’re open" : null,
    "help you find us",
  ].filter((skill): skill is string => skill !== null);
  const list = `${skills.slice(0, -1).join(", ")} and ${skills[skills.length - 1] ?? ""}`;
  return {
    id: "greeting",
    role: "assistant",
    text: `Hi there! I’m the ${business.name} concierge. I can ${list}. What can I do for you today?`,
    options: mainOptions(business),
  };
}

export function chooseServiceMessage(
  services: ConciergeService[],
  business: ConciergeBusinessInfo,
  text = "Which service would you like to book?"
): ConciergeMessage {
  if (services.length === 0) {
    return assistant(
      "There are no services to book online right now. Please get in touch and we’ll help you directly.",
      { options: contactOptions(business) }
    );
  }
  return assistant(text, { options: services.map(serviceOption) });
}

function servicesMessage(services: ConciergeService[], business: ConciergeBusinessInfo): ConciergeMessage {
  if (services.length === 0) {
    return assistant("Our service list is being updated. Please check back soon, or get in touch and we’ll help.", {
      options: contactOptions(business),
    });
  }
  return assistant(
    `Here’s what you can book online. Tap a service to pick a time, or ask me about any of them.`,
    { options: services.map(serviceOption) }
  );
}

function serviceDetailMessage(service: ConciergeService): ConciergeMessage {
  return assistant(
    `${service.name} is one of our ${service.category.toLowerCase()} services. It takes ${service.duration} and costs ${service.price}. Would you like to book it?`,
    {
      options: [
        { kind: "reply", id: `service:${service.id}`, label: `Book ${service.name}` },
        { ...SERVICES_OPTION, label: "See all services" },
      ],
    }
  );
}

function hoursMessage(business: ConciergeBusinessInfo, day?: DayMatch): ConciergeMessage {
  if (!business.showHours) {
    return assistant(`Our hours can change, so please contact ${business.name} to check when we’re open.`, {
      options: contactOptions(business),
    });
  }
  const { monFri, sat, sun } = business.hours;
  const rows = [
    monFri ? `• Mon–Fri: ${monFri}` : null,
    sat ? `• Saturday: ${sat}` : null,
    sun ? `• Sunday: ${sun}` : null,
  ].filter((row): row is string => row !== null);
  const table = rows.join("\n");
  const options = [BOOK_OPTION];

  if (rows.length === 0) {
    return assistant("Our opening hours aren’t listed yet. Please contact us to check availability.", {
      options: contactOptions(business),
    });
  }
  if (day) {
    const value = hoursFor(business, day.date);
    if (value && isClosed(business, day.date)) {
      return assistant(`Sorry, we’re closed ${day.label}. Here are our usual hours:\n${table}`, { options });
    }
    if (value) return assistant(`Yes, we’re open ${day.label}, ${value}.`, { options });
  }
  return assistant(`Here are our opening hours:\n${table}`, { options });
}

function contactMessage(business: ConciergeBusinessInfo, focus: "location" | "contact"): ConciergeMessage {
  const address = business.address ? `You’ll find us at ${business.address}.` : null;
  const reach = [
    business.phone ? `call us on ${business.phone}` : null,
    business.email ? `email ${business.email}` : null,
  ].filter((part): part is string => part !== null);
  const reachLine = reach.length > 0 ? `You can ${reach.join(" or ")}.` : null;
  const lines = (focus === "location" ? [address, reachLine] : [reachLine, address]).filter(
    (line): line is string => line !== null
  );
  return assistant(
    lines.length > 0 ? lines.join(" ") : "You’ll find all our contact details on the contact page.",
    { options: contactOptions(business) }
  );
}

function aboutMessage(business: ConciergeBusinessInfo): ConciergeMessage {
  const about = business.about?.trim();
  const short = about && about.length > 280 ? `${about.slice(0, 280).replace(/\s+\S*$/, "")}…` : about;
  return assistant(
    short
      ? `${short}\n\nWould you like to see our services?`
      : `${business.name} would love to look after you. Would you like to see our services?`,
    { options: [SERVICES_OPTION, BOOK_OPTION] }
  );
}

function cancelMessage(business: ConciergeBusinessInfo): ConciergeMessage {
  const how = business.phone ? `call us on ${business.phone}` : "get in touch";
  return assistant(
    `I can’t change existing bookings in this chat yet. To cancel or reschedule, please ${how} and the team will sort it out for you.`,
    { options: contactOptions(business) }
  );
}

function fallbackMessage(business: ConciergeBusinessInfo, services: ConciergeService[]): ConciergeMessage {
  const example = services[0] ? `“Book ${services[0].name} on Friday”` : "“What are your opening hours?”";
  return assistant(
    pick(
      `Sorry, I didn’t quite catch that. I can help with bookings, services and prices, opening hours and finding us. Try something like ${example}.`,
      `I’m not sure I understood. You can ask me things like ${example}, or tap one of the options below.`
    ),
    { options: mainOptions(business) }
  );
}

function dateOptions(business: ConciergeBusinessInfo, exclude?: string): ConciergeOption[] {
  return nextOpenDays(business, new Date(), DAYS_OFFERED)
    .map((date) => dayFormat.format(date))
    .filter((label) => label !== exclude)
    .map((label) => ({ kind: "reply", id: `date:${label}`, label }));
}

function chooseDateMessage(service: ConciergeService, business: ConciergeBusinessInfo, text?: string): ConciergeMessage {
  return assistant(
    text ??
      `${pick("Great choice!", "Lovely choice!", "Good pick!")} ${service.name} takes ${service.duration} and costs ${service.price}. Which day works for you? Tap a day or type one, like “Friday”.`,
    { options: dateOptions(business) }
  );
}

function chooseTimeMessage(dateLabel: string, text?: string): ConciergeMessage {
  return assistant(text ?? `What time suits you on ${dateLabel}? Tap a time or type one, like “2:30 pm”.`, {
    options: TIME_SLOTS.map(timeOption),
  });
}

function draftMessage(draft: ConciergeBookingDraft, text?: string): ConciergeMessage {
  return assistant(text ?? "Here’s your booking. Tap Review booking to confirm, or just type “yes”.", {
    draft,
    options: [{ kind: "reply", id: "edit", label: "Edit details" }],
  });
}

/** asks which detail to change; each choice shows its current value */
function editMessage(draft: ConciergeBookingDraft, services: ConciergeService[]): ConciergeMessage {
  const options: ConciergeOption[] = [
    { kind: "reply", id: "change:date", label: "Change day", detail: draft.dateLabel },
    { kind: "reply", id: "change:time", label: "Change time", detail: draft.time },
  ];
  if (services.length > 1) {
    options.unshift({ kind: "reply", id: "change:service", label: "Change service", detail: draft.service.name });
  }
  options.push({ kind: "reply", id: "keep", label: "Keep it as is" });
  return assistant("Sure! What would you like to change? I’ll keep everything else the same.", { options });
}

function changeSummary(before: ConciergeBookingDraft, after: ConciergeBookingDraft): string {
  const changes = [
    before.service.id !== after.service.id ? `the service to ${after.service.name}` : null,
    before.dateLabel !== after.dateLabel ? `the day to ${after.dateLabel}` : null,
    before.time !== after.time ? `the time to ${after.time}` : null,
  ].filter((change): change is string => change !== null);
  return changes.length > 0
    ? `Done! I’ve changed ${changes.join(" and ")}. Here’s your updated booking.`
    : "No problem, I’ve kept your booking as it was.";
}

// ---------------------------------------------------------------- booking steps

/** the finished booking an edit started from, if there is one */
function bookingBeforeEdit(draft: ConciergeDraftState): ConciergeBookingDraft | undefined {
  return completeDraft(draft) ?? draft.previous;
}

function startBooking(ctx: ConciergeContext, service?: ConciergeService): ConciergeReply {
  if (!service) return { draft: {}, message: chooseServiceMessage(ctx.services, ctx.business) };
  return { draft: { service }, message: chooseDateMessage(service, ctx.business) };
}

/** every detail is known; an edit goes straight back to the confirmation */
function finishBooking(draft: ConciergeBookingDraft, previous?: ConciergeBookingDraft): ConciergeReply {
  if (!previous) return { draft, message: draftMessage(draft) };
  return { draft, message: draftMessage(draft, changeSummary(previous, draft)), review: draft };
}

/** re-asks one detail and keeps the others */
function changeDetail(ctx: ConciergeContext, detail: string): ConciergeReply {
  const { business, services, draft } = ctx;
  const previous = bookingBeforeEdit(draft);
  const service = draft.service ?? previous?.service;
  const dateLabel = draft.dateLabel ?? previous?.dateLabel;
  const time = draft.time ?? previous?.time;
  if (!service) return startBooking(ctx);
  const keep = (label: string): ConciergeOption[] => (previous ? [{ kind: "reply", id: "keep", label: `Keep ${label}` }] : []);

  if (detail === "service") {
    if (!previous || !dateLabel || !time) return startBooking(ctx);
    return {
      draft: { dateLabel, time, previous },
      message: assistant(`Which service would you like instead? I’ll keep ${dateLabel} at ${time}.`, {
        options: [...services.filter((item) => item.id !== service.id).map(serviceOption), ...keep(service.name)],
      }),
    };
  }
  if (detail === "time" && dateLabel) {
    return {
      draft: { service, dateLabel, previous },
      message: assistant(`Which time would you prefer on ${dateLabel}?`, {
        options: [
          ...TIME_SLOTS.filter((slot) => slot !== previous?.time).map(timeOption),
          ...keep(previous?.time ?? ""),
        ],
      }),
    };
  }
  return {
    draft: { service, time, previous },
    message: assistant(time ? `Which day would you prefer? I’ll keep ${time}.` : "Which day would you prefer?", {
      options: [...dateOptions(business, previous?.dateLabel), ...keep(previous?.dateLabel ?? "")],
    }),
  };
}

/** a chosen service; keeps the day and time when only the service is being changed */
function pickService(ctx: ConciergeContext, service: ConciergeService | undefined): ConciergeReply {
  const { dateLabel, time, previous } = ctx.draft;
  if (service && !ctx.draft.service && dateLabel && time) return finishBooking({ service, dateLabel, time }, previous);
  return startBooking(ctx, service);
}

/** a chosen day; keeps the time when only the day is being changed */
function pickDate(ctx: ConciergeContext, service: ConciergeService, dateLabel: string, text?: string): ConciergeReply {
  const previous = bookingBeforeEdit(ctx.draft);
  const { time } = ctx.draft;
  if (time) return finishBooking({ service, dateLabel, time }, previous);
  return { draft: { service, dateLabel, previous }, message: chooseTimeMessage(dateLabel, text) };
}

function pickDay(ctx: ConciergeContext, service: ConciergeService, day: DayMatch): ConciergeReply {
  const { business } = ctx;
  const retry = { service, time: ctx.draft.time, previous: bookingBeforeEdit(ctx.draft) };
  if (day.isToday) {
    const call = business.phone ? `, but you can call us on ${business.phone} to check for a gap today` : "";
    return {
      draft: retry,
      message: chooseDateMessage(service, business, `We can’t take same-day bookings online${call}. Which other day works for you?`),
    };
  }
  if (isClosed(business, day.date)) {
    return {
      draft: retry,
      message: chooseDateMessage(
        service,
        business,
        `Sorry, we’re closed on ${weekdayFormat.format(day.date)}s. Here are the next days we’re open:`
      ),
    };
  }
  const dateLabel = dayFormat.format(day.date);
  return pickDate(ctx, service, dateLabel, `${dateLabel} it is. What time suits you?`);
}

function pickTime(ctx: ConciergeContext, service: ConciergeService, dateLabel: string, time: TimeMatch): ConciergeReply {
  const previous = bookingBeforeEdit(ctx.draft);
  if (time.kind === "slot") return finishBooking({ service, dateLabel, time: time.slot }, previous);
  const draft = { service, dateLabel, previous };
  const allTimes: ConciergeOption = { kind: "reply", id: "change:time", label: "See all times" };
  if (time.slots.length === 0) {
    return {
      draft,
      message: chooseTimeMessage(dateLabel, `We don’t have anything ${time.asked} on ${dateLabel}. Here are all the times:`),
    };
  }
  const text =
    time.kind === "near"
      ? `${time.asked} isn’t available on ${dateLabel}, but these times are close:`
      : `Here are the times ${time.asked} on ${dateLabel}:`;
  return { draft, message: assistant(text, { options: [...time.slots.map(timeOption), allTimes] }) };
}

/** a day, and maybe a time, typed in one go: "friday at 2pm" */
function pickDayAndTime(ctx: ConciergeContext, service: ConciergeService, day: DayMatch, text: string): ConciergeReply {
  const reply = pickDay(ctx, service, day);
  const dateLabel = reply.draft?.dateLabel;
  const time = dateLabel ? findTime(text, false) : null;
  return dateLabel && time ? pickTime(ctx, service, dateLabel, time) : reply;
}

/** "edit details": choose what to change instead of starting over */
export function editBooking(booking: ConciergeBookingDraft, services: ConciergeService[]): ConciergeReply {
  return { draft: booking, message: editMessage(booking, services) };
}

// ---------------------------------------------------------------- intents

const CANCEL = /\b(cancel|cancellation|reschedule|rebook|move my|change my (booking|appointment))\b/;
const AFFIRM = /^(yes|yep|yeah|yup|sure|ok|okay|confirm|book it|sounds good|perfect|great|correct|go ahead|lets do it)( please| thanks| thank you)?$/;
const NEGATE = /^(no|nope|nah|not yet|wait)\b/;
const KEEP = /^(keep|never ?mind|leave it|go back)\b/;
const EDIT = /^(please )?(edit|change|((can i|i want to|id like to) (edit|change)))( (it|that|something|details|the details|my details|booking|my booking|the booking|my appointment))?( please)?$/;
const CHANGE = /\b(change|different|another|other|switch|instead)\b/;
const BOOK = /\b(book|booking|appointment|appt|schedule|reserve|reservation|slots?|availability|available)\b/;
const PRICE = /\b(prices?|pricing|costs?|how much|rates?|fees?)\b/;
const SERVICES = /\b(services?|treatments?|offer|offers|do you do|what do you have|menu|list)\b/;
const HOURS = /\b(hours?|open|opening|close|closing|closed|when are you)\b/;
const LOCATION = /\b(where|address|location|located|directions|find you|get there|parking|map)\b/;
const CONTACT = /\b(phone|call|number|contact|email|e mail|reach|talk to|speak to|human|person|someone)\b/;
const THANKS = /\b(thanks|thank you|thank u|thx|ty|cheers|salamat)\b/;
const BYE = /\b(bye|goodbye|see you|see ya|thats all|nothing else|im done)\b/;
const GREETING = /^(hi|hello|hey|hiya|howdy|greetings|good (morning|afternoon|evening))\b/;
const ABOUT = /\b(about (you|the (salon|business|team|place|shop))|who are you|tell me about (you|yourselves)|your story)\b/;
const HELP = /\b(help|what can you do|what do you do|options)\b/;

/** answers a tapped quick reply */
export function respondToOption(option: ConciergeOption, ctx: ConciergeContext): ConciergeReply {
  if (option.kind === "link") return {};
  const { business, services, draft } = ctx;

  if (option.id === "book") return startBooking(ctx);
  if (option.id === "services") return { message: servicesMessage(services, business) };
  if (option.id === "hours") return { message: hoursMessage(business) };
  if (option.id === "location") return { message: contactMessage(business, "location") };

  // option ids are "<kind>:<value>"; the value itself may contain colons (times, links)
  const separator = option.id.indexOf(":");
  const kind = separator === -1 ? option.id : option.id.slice(0, separator);
  const value = separator === -1 ? "" : option.id.slice(separator + 1);

  const booking = bookingBeforeEdit(draft);
  if (kind === "edit" && booking) return editBooking(booking, services);
  if (kind === "keep" && booking) return finishBooking(booking, booking);
  if (kind === "service") return pickService(ctx, services.find((service) => service.id === value));
  if (kind === "change") return changeDetail(ctx, value);
  if (!draft.service) return startBooking(ctx);
  if (kind === "date" && value) return pickDate(ctx, draft.service, value);
  if (kind === "time" && value && draft.dateLabel) {
    return pickTime(ctx, draft.service, draft.dateLabel, { kind: "slot", slot: value });
  }
  return {};
}

/** answers typed text */
export function respond(input: string, ctx: ConciergeContext): ConciergeReply {
  const text = normalize(input);
  const { business, services, draft } = ctx;
  const now = new Date();
  if (!text) return {};

  // a finished booking, or one detail of it being changed
  const complete = completeDraft(draft);
  const booking = bookingBeforeEdit(draft);
  if (draft.previous && KEEP.test(text)) return finishBooking(draft.previous, draft.previous);
  if (complete && AFFIRM.test(text)) return { review: complete };
  if (complete && KEEP.test(text)) return finishBooking(complete, complete);
  if (booking && (EDIT.test(text) || NEGATE.test(text))) return editBooking(booking, services);

  if (CANCEL.test(text)) return { message: cancelMessage(business) };

  // a booking in progress: read days and times first
  const service = draft.service;
  const asksSomethingElse = HOURS.test(text) || LOCATION.test(text) || CONTACT.test(text);
  if (service && !asksSomethingElse) {
    const day = findDay(text, now);
    if (day) return pickDayAndTime(ctx, service, day, input);
    const time = findTime(input, draft.dateLabel !== undefined && !draft.time);
    if (time && draft.dateLabel) return pickTime(ctx, service, draft.dateLabel, time);
    if (time) {
      return {
        message: chooseDateMessage(service, business, "Let’s pick a day first, then I’ll show you the times."),
      };
    }
  }
  if ((service ?? booking) && CHANGE.test(text)) {
    if (/\bservice\b/.test(text)) return changeDetail(ctx, "service");
    if (/\btime\b/.test(text)) return changeDetail(ctx, "time");
    if (/\b(day|date)\b/.test(text)) return changeDetail(ctx, "date");
  }

  // a service named in the text
  const matches = matchServices(text, services);
  const wantsBooking = BOOK.test(text);
  const [match] = matches;
  if (matches.length === 1 && match) {
    const day = findDay(text, now);
    if (day) return pickDayAndTime({ ...ctx, draft: {} }, match, day, input);
    // naming a service while changing one swaps it and keeps the day and time
    if (booking && !draft.service) return pickService(ctx, match);
    if (complete && CHANGE.test(text)) return finishBooking({ ...complete, service: match }, complete);
    return wantsBooking ? startBooking(ctx, match) : { message: serviceDetailMessage(match) };
  }
  if (matches.length > 1) {
    return {
      message: assistant(
        wantsBooking
          ? "A few of our services match that. Which one would you like to book?"
          : "A few of our services match that. Which one did you mean?",
        { options: matches.map(serviceOption) }
      ),
    };
  }

  if (wantsBooking) return startBooking(ctx);
  if (PRICE.test(text) || SERVICES.test(text)) return { message: servicesMessage(services, business) };
  if (HOURS.test(text)) return { message: hoursMessage(business, findDay(text, now) ?? undefined) };
  if (LOCATION.test(text)) return { message: contactMessage(business, "location") };
  if (CONTACT.test(text)) return { message: contactMessage(business, "contact") };
  if (ABOUT.test(text)) return { message: aboutMessage(business) };
  if (THANKS.test(text)) {
    return {
      message: assistant(pick("You’re welcome! Anything else I can help with?", "Happy to help! Is there anything else you need?"), {
        options: mainOptions(business),
      }),
    };
  }
  if (BYE.test(text)) {
    return { message: assistant(`Thanks for chatting with ${business.name}. Have a lovely day!`) };
  }
  if (GREETING.test(text)) {
    return {
      message: assistant(pick("Hello! How can I help you today?", "Hi! What can I do for you today?"), {
        options: mainOptions(business),
      }),
    };
  }
  if (HELP.test(text)) {
    return {
      message: assistant(
        "Here’s what I can help with:\n• Booking an appointment\n• Services and prices\n• Opening hours\n• Finding us and getting in touch\nTap an option or type your question.",
        { options: mainOptions(business) }
      ),
    };
  }
  // todo(ai-concierge): send unmatched text to the concierge backend
  return { message: fallbackMessage(business, services) };
}
