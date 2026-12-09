import type { SubmissionDocument } from "../../lib/applications/admin-types.ts";
import { manilaDateKey } from "../../lib/manila.ts";

export const REVIEW_TARGET_DAYS = 3;
export const REVIEW_PAGE_SIZE = 10;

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
  changeRequest: { documents: string[]; details: string[]; note: string | null; expiresAt: string } | null;
  decidedAt: string | null;
  decidedBy: string | null;
  reason: string | null;
  documents: SubmissionDocument[];
  previousRejections: { rejectedAt: string; reason: string }[];
  /** rejected, but its files and login are not erased yet */
  erasePending: boolean;
  emailSent: boolean | null;
};

export type ReviewQuery = { tab: ReviewTab; query: string; sort: ReviewSort; page: number };

export type ReviewPage = {
  /** when the data was read, so waiting times match on server and browser */
  now: string;
  tab: ReviewTab;
  items: ReviewItem[];
  total: number;
  page: number;
  pages: number;
  /** all submissions waiting, whatever is on screen */
  pending: number;
};

export type ReviewStats = { pending: number; overdue: number; reviewedToday: number };

export type ReviewWorkspaceData = {
  initial: ReviewPage;
  stats: ReviewStats;
  /** the submission a link asked for, which may not be on the first page */
  selected: ReviewItem | null;
  mailConfigured: boolean;
};

/** longest waiting first while a submission is open, newest decision first afterwards */
export function defaultSort(tab: ReviewTab): ReviewSort {
  return tab === "pending" || tab === "changes_requested" ? "oldest" : "newest";
}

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

export function daysWaiting(submittedAt: string, now: string): number {
  const dayNumber = (value: string) => Date.parse(`${manilaDateKey(value)}T00:00:00Z`) / 86_400_000;
  return Math.max(0, dayNumber(now) - dayNumber(submittedAt));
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

export function missingRequired(documents: readonly SubmissionDocument[]): SubmissionDocument[] {
  return documents.filter((document) => document.required && document.status === "missing");
}
