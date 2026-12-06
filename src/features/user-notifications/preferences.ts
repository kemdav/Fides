// what a person can choose to hear about, and where
import type { Audience } from "./schema.ts";

export type Channels = { inApp: boolean; email: boolean };

export type Topic = "bookings" | "visits" | "inquiries" | "reminders" | "payments" | "waitlist";

type TopicInfo = { topic: Topic; label: string; description: string };

const team: readonly TopicInfo[] = [
  { topic: "bookings", label: "Bookings", description: "New, changed and cancelled appointments." },
  { topic: "visits", label: "Check-ins and waiting list", description: "Arrivals and bookings made from the waiting list." },
  { topic: "inquiries", label: "Storefront inquiries", description: "Messages sent from your storefront." },
];

const customer: readonly TopicInfo[] = [
  { topic: "bookings", label: "Bookings", description: "Confirmations, changes and cancellations." },
  { topic: "reminders", label: "Reminders", description: "The day before an appointment." },
  { topic: "payments", label: "Payments", description: "When a payment is recorded." },
  { topic: "waitlist", label: "Waiting list", description: "When a slot opens up." },
];

/** service staff never receive inquiries, so they are not asked about them */
export function topicsFor(audience: Audience, role: string | null): readonly TopicInfo[] {
  if (audience === "customer") return customer;
  return role === "staff" ? team.filter((info) => info.topic !== "inquiries") : team;
}

/** what applies until someone chooses. the database uses the same */
export function defaultChannels(audience: Audience): Channels {
  return { inApp: true, email: audience === "customer" };
}
