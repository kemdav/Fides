// scripted replies so the drawer can be built and reviewed front-end only.
// todo(ai-concierge): replace with the concierge service once the backend
// exists; keep the same message/option shapes so the ui does not change.
import type {
  ConciergeMessage,
  ConciergeOption,
  ConciergeService,
} from "./concierge-types";

export const TIME_SLOTS = ["9:00 AM", "10:30 AM", "1:00 PM", "2:30 PM", "4:00 PM"];

export type OpeningHours = {
  monFri?: string | null;
  sat?: string | null;
  sun?: string | null;
};

const timeFormat = new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" });

/** "2:45 PM"; only call in the browser (event handlers, timers) */
export function formatMessageTime(date: Date): string {
  return timeFormat.format(date);
}

let messageCount = 0;
export function messageId(): string {
  messageCount += 1;
  return `m${messageCount}`;
}

export const MAIN_OPTIONS: ConciergeOption[] = [
  { kind: "reply", id: "book", label: "Book an appointment" },
  { kind: "reply", id: "services", label: "Services & prices" },
  { kind: "reply", id: "hours", label: "Opening hours" },
];

export function greeting(businessName: string): ConciergeMessage {
  return {
    id: "greeting",
    role: "assistant",
    text: `Hi there! I’m the ${businessName} concierge. I can help you find a service and book a time that suits you.`,
    options: MAIN_OPTIONS,
  };
}

export function chooseServiceMessage(services: ConciergeService[]): ConciergeMessage {
  if (services.length === 0) {
    return {
      id: messageId(),
      role: "assistant",
      text: "There are no services available to book online right now. Please contact us and we’ll help you directly.",
      options: MAIN_OPTIONS.filter((option) => option.id !== "book"),
    };
  }
  return {
    id: messageId(),
    role: "assistant",
    text: "Which service would you like to book?",
    options: services.map((service) => ({
      kind: "reply",
      id: `service:${service.id}`,
      label: service.name,
      detail: `${service.duration} · ${service.price}`,
    })),
  };
}

export function servicesMessage(services: ConciergeService[]): ConciergeMessage {
  const lines = services.map((service) => `• ${service.name}: ${service.duration}, ${service.price}`);
  return {
    id: messageId(),
    role: "assistant",
    text:
      services.length > 0
        ? `Here’s what we offer:\n${lines.join("\n")}`
        : "Our service list is being updated. Please check back soon.",
    options: [{ kind: "reply", id: "book", label: "Book an appointment" }],
  };
}

export function hoursMessage(hours: OpeningHours): ConciergeMessage {
  const rows = [
    hours.monFri ? `• Mon–Fri: ${hours.monFri}` : null,
    hours.sat ? `• Saturday: ${hours.sat}` : null,
    hours.sun ? `• Sunday: ${hours.sun}` : null,
  ].filter((row): row is string => row !== null);
  return {
    id: messageId(),
    role: "assistant",
    text:
      rows.length > 0
        ? `Our opening hours:\n${rows.join("\n")}`
        : "Our opening hours aren’t listed yet. Please contact us to check availability.",
    options: [{ kind: "reply", id: "book", label: "Book an appointment" }],
  };
}

/** the next few days, starting tomorrow, as quick replies */
export function chooseDateMessage(service: ConciergeService): ConciergeMessage {
  const today = new Date();
  const format = new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric" });
  const options: ConciergeOption[] = Array.from({ length: 5 }, (_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + index + 1);
    const label = format.format(date);
    return { kind: "reply", id: `date:${label}`, label };
  });
  return {
    id: messageId(),
    role: "assistant",
    text: `Great choice! ${service.name} takes ${service.duration} and costs ${service.price}. Which day works for you?`,
    options,
  };
}

export function chooseTimeMessage(dateLabel: string): ConciergeMessage {
  return {
    id: messageId(),
    role: "assistant",
    text: `What time would you prefer on ${dateLabel}?`,
    options: TIME_SLOTS.map((time) => ({ kind: "reply", id: `time:${time}`, label: time })),
  };
}

export function fallbackMessage(businessName: string, contactHref: string): ConciergeMessage {
  return {
    id: messageId(),
    role: "assistant",
    text: `I can help with bookings, services and opening hours. For anything else, please get in touch with ${businessName}.`,
    options: [...MAIN_OPTIONS, { kind: "link", id: "contact", label: "Contact us", href: contactHref }],
  };
}

/** maps free text to one of the scripted intents */
export function detectIntent(text: string): "book" | "services" | "hours" | null {
  const value = text.toLowerCase();
  if (/\b(book|booking|appointment|schedule|reserve)\b/.test(value)) return "book";
  if (/\b(service|services|price|prices|cost|how much|menu)\b/.test(value)) return "services";
  if (/\b(hour|hours|open|opening|close|closing)\b/.test(value)) return "hours";
  return null;
}
