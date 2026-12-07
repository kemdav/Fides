// shared by the inquiries inbox screens and server code. no server imports here.

export const INQUIRY_STATUSES = ["Unread", "Read", "Resolved"] as const;
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];
export type DbInquiryStatus = "unread" | "read" | "resolved";

export const INQUIRY_LIST_LIMIT = 500;
export const INQUIRY_NOTE_MAX_LENGTH = 2000;

export type InquiryItem = {
  id: string;
  sender: string;
  email?: string;
  phone?: string;
  subject: string;
  message: string;
  receivedAt: string;
  status: InquiryStatus;
  note: string;
};

export type InquiryDbRow = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  topic: string;
  message: string;
  created_at: string;
  status: string;
  internal_note: string;
};

export type InquiryStatusCounts = Record<"All" | InquiryStatus, number>;

export function statusFromDb(stored: string | null | undefined): InquiryStatus {
  if (stored === "resolved") return "Resolved";
  if (stored === "read") return "Read";
  return "Unread";
}

export function statusToDb(status: InquiryStatus): DbInquiryStatus {
  if (status === "Resolved") return "resolved";
  if (status === "Read") return "read";
  return "unread";
}

export function rowToInquiry(row: InquiryDbRow): InquiryItem {
  const email = row.email.trim();
  const phone = row.phone?.trim() ?? "";
  return {
    id: row.id,
    sender: row.name,
    ...(email ? { email } : {}),
    ...(phone ? { phone } : {}),
    subject: row.topic,
    message: row.message,
    receivedAt: row.created_at,
    status: statusFromDb(row.status),
    note: row.internal_note,
  };
}

export function countInquiriesByStatus(items: readonly Pick<InquiryItem, "status">[]): InquiryStatusCounts {
  const counts: InquiryStatusCounts = { All: items.length, Unread: 0, Read: 0, Resolved: 0 };
  for (const item of items) {
    counts[item.status] += 1;
  }
  return counts;
}
