export const SUPPORT_PAGE_SIZE = 20;

export type SupportStatus = "new" | "answered" | "archived";
export type SupportStatusFilter = SupportStatus | "all";
export type SupportFilters = { query: string; status: SupportStatusFilter };

export type SupportItem = {
  id: string;
  name: string;
  email: string;
  topic: string;
  message: string;
  status: SupportStatus;
  createdAt: string;
  handledAt: string | null;
};

export type SupportPage = { rows: SupportItem[]; total: number; page: number; pages: number; now: string };

export const statusLabels: Record<SupportStatus, string> = { new: "New", answered: "Answered", archived: "Archived" };

/** opens the admin's own mail app with the subject filled in */
export function replyHref(item: Pick<SupportItem, "email" | "topic">): string {
  return `mailto:${item.email}?subject=${encodeURIComponent(`Re: ${item.topic}`)}`;
}
