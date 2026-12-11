// shared by the plan screens and their server code. no server imports here.

export type Plan = {
  code: string;
  name: string;
  eyebrow: string;
  description: string;
  /** the bullet points the pricing pages show */
  features: string[];
  /** pesos per month */
  price: number;
  /** null means unlimited, as for the other limits */
  staffLimit: number | null;
  branchLimit: number | null;
  appointmentLimit: number | null;
  customDomain: boolean;
  commissions: boolean;
  inventory: boolean;
  /** false once archived: not offered to new subscribers */
  active: boolean;
  /** businesses currently on it */
  subscribers: number;
};

export type PlanList = { plans: Plan[]; mailConfigured: boolean };

export function limitLabel(limit: number | null, one: string, many = `${one}s`): string {
  if (limit === null) return `Unlimited ${many}`;
  return `${limit.toLocaleString("en-PH")} ${limit === 1 ? one : many}`;
}

export function subscribersLabel(count: number): string {
  return `${count} subscribed ${count === 1 ? "business" : "businesses"}`;
}

/** the stable identifier of a new plan, from its name */
export function planCodeFrom(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 40)
    .replace(/^-+|-+$/g, "");
}

export type PlanDraft = {
  name: string;
  price: string;
  eyebrow: string;
  description: string;
  /** one per line */
  features: string;
  staffLimit: string;
  branchLimit: string;
  appointmentLimit: string;
  customDomain: boolean;
  commissions: boolean;
  inventory: boolean;
};

export function draftOf(plan?: Plan): PlanDraft {
  return {
    name: plan?.name ?? "",
    price: plan ? String(plan.price) : "",
    eyebrow: plan?.eyebrow ?? "",
    description: plan?.description ?? "",
    features: plan?.features.join("\n") ?? "",
    staffLimit: plan?.staffLimit?.toString() ?? "",
    branchLimit: plan?.branchLimit?.toString() ?? "",
    appointmentLimit: plan?.appointmentLimit?.toString() ?? "",
    customDomain: plan?.customDomain ?? false,
    commissions: plan?.commissions ?? false,
    inventory: plan?.inventory ?? false,
  };
}

/** what the form sends. an empty limit is unlimited; anything unreadable becomes NaN for the schema to refuse */
export function inputFromDraft(draft: PlanDraft, code?: string) {
  const limit = (value: string) => (value.trim() === "" ? null : Number(value));
  return {
    code,
    name: draft.name,
    price: draft.price.trim() === "" ? Number.NaN : Number(draft.price),
    eyebrow: draft.eyebrow,
    description: draft.description,
    features: draft.features.split("\n").map((line) => line.trim()).filter(Boolean),
    staffLimit: limit(draft.staffLimit),
    branchLimit: limit(draft.branchLimit),
    appointmentLimit: limit(draft.appointmentLimit),
    customDomain: draft.customDomain,
    commissions: draft.commissions,
    inventory: draft.inventory,
  };
}
