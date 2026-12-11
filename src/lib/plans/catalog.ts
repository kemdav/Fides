// the plans as the public pages show them. pure module: used on the server and in the browser.

export type PublicPlan = {
  code: string;
  name: string;
  /** pesos per month */
  price: number;
  description: string;
  /** "(Includes all Basic features, plus:)" when the plan builds on another */
  includes: string | null;
  features: string[];
};

export type TierRow = {
  code: string;
  name: string;
  price_cents: number;
  description: string;
  features: string[];
};

const BUILDS_ON = /^Everything in (.+)$/i;

export type TierLimits = {
  staff: number | null;
  appointments: number | null;
  branches: number | null;
  /** the plan options the app enforces besides the limits */
  customDomain: boolean;
  commissions: boolean;
  inventory: boolean;
};

const countText = (value: number | null, up: (n: string) => string, none: string) => (value === null ? none : up(value.toLocaleString("en-PH")));

/** the limits the plan enforces, worded for the pricing page so the bullets cannot disagree with them */
export function limitLines(limits: TierLimits): string[] {
  return [
    countText(limits.staff, (n) => `Up to ${n} staff accounts`, "Unlimited staff accounts"),
    countText(limits.appointments, (n) => `Up to ${n} bookings a month`, "Unlimited bookings"),
    limits.branches === null ? "Unlimited locations" : `${limits.branches.toLocaleString("en-PH")} ${limits.branches === 1 ? "location" : "locations"}`,
    ...(limits.customDomain ? ["Custom domain"] : []),
    ...(limits.commissions ? ["Staff commission reports"] : []),
    ...(limits.inventory ? ["Inventory tracking"] : []),
  ];
}

// what the generated lines already say. a typed bullet about these could disagree with what is enforced
const GENERATED_TOPICS: readonly { pattern: RegExp; source: string }[] = [
  { pattern: /\bstaff accounts?\b/i, source: "the staff limit" },
  { pattern: /\bbookings?\b.*\b(a|per|each) month\b|\b(unlimited|monthly) bookings?\b/i, source: "the bookings a month limit" },
  { pattern: /\b(unlimited|up to [\d,]+|[\d,]+)\s+(locations?|branch(es)?)\b|\bmulti-?branch management\b/i, source: "the locations limit" },
  { pattern: /\bcustom domains?\b/i, source: "the custom domain option" },
  { pattern: /\bcommissions?\b/i, source: "the commissions option" },
  { pattern: /\binventory\b/i, source: "the inventory option" },
];

/** which plan setting a typed bullet repeats, or null when it is free to use */
export function generatedTopicOf(line: string): string | null {
  return GENERATED_TOPICS.find((topic) => topic.pattern.test(line))?.source ?? null;
}

/** the limit lines go right after an "Everything in X" line, or first when there is none */
export function withLimits(row: TierRow, limits: TierLimits | undefined): TierRow {
  if (!limits) return row;
  const [first, ...rest] = row.features;
  return first !== undefined && BUILDS_ON.test(first)
    ? { ...row, features: [first, ...limitLines(limits), ...rest] }
    : { ...row, features: [...limitLines(limits), ...row.features] };
}

/** A tier whose first feature is "Everything in X" shows that as a heading, not as a bullet. */
export function toPublicPlan(row: TierRow): PublicPlan {
  const [first, ...rest] = row.features;
  const base = first ? BUILDS_ON.exec(first)?.[1] : undefined;
  return {
    code: row.code,
    name: row.name,
    price: row.price_cents / 100,
    description: row.description,
    includes: base ? `(Includes all ${base} features, plus:)` : null,
    features: base ? rest : row.features,
  };
}

/** The plan preselected at sign-up. */
export function defaultPlanCode(plans: readonly PublicPlan[]): string {
  return plans.find((plan) => plan.code === "business")?.code ?? plans[0]?.code ?? "business";
}

/** Plan codes saved in registration drafts before the two plan catalogs were merged. */
export function currentPlanCode(code: string, plans: readonly PublicPlan[]): string {
  const renamed = code === "starter" ? "basic" : code === "professional" ? "business" : code;
  return plans.some((plan) => plan.code === renamed) ? renamed : defaultPlanCode(plans);
}

/**
 * Shown only when the database cannot be reached (for example a build without one).
 * `subscription_tiers` is the real catalog.
 */
export const FALLBACK_TIERS: readonly TierRow[] = [
  {
    code: "basic",
    name: "Basic",
    price_cents: 49900,
    description:
      "Get started with essential tools to manage your services and bookings. Ideal for new providers building their business.",
    features: [
      "Real-Time Booking Calendar",
      "Custom Service & Pricing Menu",
      "Staff & Resource Allocation",
      "Walk-in Registration & Booking",
      "QR Code Check-in System",
      "Instant Booking & Status Email Alerts",
      "Status Tracking & Audit Logs",
      "Daily Operations Dashboard",
      "Customer Profile & Visit History",
      "Basic Sales & Activity Reports",
      "Annual BIR Tax-Ready Reports",
    ],
  },
  {
    code: "business",
    name: "Business",
    price_cents: 149900,
    description:
      "Unlock powerful tools to grow your bookings and streamline your daily operations. Ideal for growing providers ready to expand their reach.",
    features: [
      "Everything in Basic",
      "24/7 AI Booking Assistant",
      "Automated Email Reminders",
      "Smart Waiting List Management",
      "Detailed Sales & Operational Analytics",
      "Quarterly BIR Tax-Ready Reports",
    ],
  },
  {
    code: "enterprise",
    name: "Enterprise",
    price_cents: 299900,
    description:
      "Take your business further with advanced tools for teams, locations, and operations. Ideal for established providers ready to scale.",
    features: [
      "Everything in Business",
      "Centralized Executive Dashboard & Analytics",
      "Consolidated Multi-Branch BIR Reporting",
      "Location-Based Role & Access Control",
    ],
  },
];
