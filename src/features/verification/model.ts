import type { SubmissionDocument } from "../../lib/applications/admin-types.ts";

export const REVIEW_TARGET_DAYS = 3;

export type ReviewStatus = "pending" | "changes_requested" | "approved" | "suspended" | "rejected";
export type ReviewTab = "pending" | "changes_requested" | "approved" | "rejected";
export type ReviewSort = "oldest" | "newest";

export type ReviewItem = {
  /** application id, or the history record id once a rejected application has been erased */
  id: string;
  status: ReviewStatus;
  reference: string;
  initials: string;
  business: string;
  category: string;
  owner: string;
  email: string;
  phone: string;
  location: string;
  address: string;
  plan: string;
  establishedYear: number | null;
  requestedSlug: string | null;
  dateOfBirth: string | null;
  idType: string;
  submittedAt: string;
  /** when the wait for a review started: the latest resubmission, else the submission */
  waitingSince: string;
  resubmittedAt: string | null;
  changeRequest: { documents: string[]; note: string | null; expiresAt: string } | null;
  decidedAt: string | null;
  decidedBy: string | null;
  reason: string | null;
  documents: SubmissionDocument[];
  previousRejections: { rejectedAt: string; reason: string }[];
  /** rejected, but its files and login are not erased yet */
  erasePending: boolean;
  emailSent: boolean | null;
};

export type ReviewQueueData = {
  /** when the data was read, so waiting times match on server and browser */
  now: string;
  items: ReviewItem[];
  reviewedToday: number;
  mailConfigured: boolean;
};

export const REVIEW_CHECKS = [
  "Business name matches the permit",
  "Permit is valid and legible",
  "Owner identity matches the registration",
] as const;

export const statusLabels: Record<ReviewStatus, string> = {
  pending: "Pending",
  changes_requested: "Changes requested",
  approved: "Approved",
  suspended: "Suspended",
  rejected: "Rejected",
};

export function tabOf(status: ReviewStatus): ReviewTab {
  return status === "suspended" ? "approved" : status;
}

const manilaDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" });

export function daysWaiting(submittedAt: string, now: string): number {
  const dayNumber = (value: string) => Date.parse(`${manilaDay.format(new Date(value))}T00:00:00Z`) / 86_400_000;
  return Math.max(0, dayNumber(now) - dayNumber(submittedAt));
}

/** midnight in manila (utc+8, no daylight saving) for the day containing `now` */
export function startOfManilaDay(now: string): string {
  return new Date(`${manilaDay.format(new Date(now))}T00:00:00+08:00`).toISOString();
}

export function isOverdue(item: Pick<ReviewItem, "status" | "waitingSince">, now: string): boolean {
  return item.status === "pending" && daysWaiting(item.waitingSince, now) > REVIEW_TARGET_DAYS;
}

export function formatWaiting(days: number): string {
  if (days === 0) return "Today";
  return days === 1 ? "1 day" : `${days} days`;
}

export function formatReviewDate(value: string): string {
  return new Date(value).toLocaleDateString("en-PH", { timeZone: "Asia/Manila", month: "short", day: "numeric", year: "numeric" });
}

export function matchesQuery(item: Pick<ReviewItem, "business" | "reference" | "owner" | "email">, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return [item.business, item.reference, item.owner, item.email].some((value) => value.toLowerCase().includes(needle));
}

export function sortItems<T extends Pick<ReviewItem, "waitingSince" | "decidedAt" | "reference">>(items: readonly T[], sort: ReviewSort): T[] {
  const direction = sort === "oldest" ? 1 : -1;
  const when = (item: T) => Date.parse(item.decidedAt ?? item.waitingSince);
  return [...items].sort((a, b) => direction * (when(a) - when(b) || a.reference.localeCompare(b.reference)));
}

export function missingRequired(documents: readonly SubmissionDocument[]): SubmissionDocument[] {
  return documents.filter((document) => document.required && document.status === "missing");
}
