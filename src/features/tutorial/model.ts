export const TOUR_KEYS = ["booking", "storefront"] as const;
export type TourKey = (typeof TOUR_KEYS)[number];

/** guides for people who run a business, kept apart from the customer guides */
export const MERCHANT_TOUR_KEYS = ["branding"] as const;
export type MerchantTourKey = (typeof MERCHANT_TOUR_KEYS)[number];

export const TOUR_STATUSES = ["in_progress", "completed", "dismissed"] as const;
export type TourStatus = (typeof TOUR_STATUSES)[number];

/** where a customer is in a tutorial. step counts from 0 */
export type TourProgress = { status: TourStatus; step: number };

export type TourState =
  | { kind: "customer"; profileId: string; saved: Record<TourKey, TourProgress | null> }
  | { kind: "guest" | "unavailable" };

export function guestTourStorageKey(state: TourState, tour: TourKey, slug: string): string | null {
  return state.kind === "guest" && tour === "storefront" ? `fides:guest-storefront-tour:v2:${slug}` : null;
}

/** the value the browser keeps for the tour: the step number while it runs, "done" once it is over */
export function toLocalValue(progress: TourProgress): string {
  return progress.status === "in_progress" ? String(progress.step) : "done";
}

/** a closed tour is never reopened by a saved step that is out of range */
export function clampStep(step: number, stepCount: number): number {
  return Math.min(Math.max(0, Math.trunc(step)), Math.max(0, stepCount - 1));
}
