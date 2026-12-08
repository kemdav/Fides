// shared by the inquiries inbox screens and server code. no server imports here.

export const INQUIRY_STATUSES = ["Unread", "Read", "Resolved"] as const;
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];
export type DbInquiryStatus = "unread" | "read" | "resolved";

export const INQUIRY_LIST_LIMIT = 500;
export const INQUIRY_ALERTS_LIMIT = 20;
export const INQUIRY_NOTE_MAX_LENGTH = 2000;
export const INQUIRY_NOTIFICATION_TYPE = "storefront_inquiry";

export type InquiryAlertItem = {
  id: string;
  inquiryId: string;
  title: string;
  description: string;
  timestamp: string;
  unread: boolean;
};

export type InquiryNotificationDbRow = {
  id: string;
  created_at: string;
  read_at: string | null;
  payload: unknown;
};

export type InquiryAlertEmailInput = {
  businessName: string;
  tenantSlug: string;
  siteUrl: string;
  inquiryId?: string | null;
  senderName: string;
  senderEmail: string;
  senderPhone?: string | null;
  topic: string;
  message: string;
  receivedAt: string;
  accentColor?: string | null;
};

export type InquiryAlertEmail = {
  subject: string;
  html: string;
  text: string;
  replyTo: string;
};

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

export function notificationRowToAlert(row: InquiryNotificationDbRow): InquiryAlertItem | null {
  const payload =
    row.payload && typeof row.payload === "object" && !Array.isArray(row.payload)
      ? (row.payload as Record<string, unknown>)
      : null;
  const inquiryId = typeof payload?.inquiry_id === "string" ? payload.inquiry_id.trim() : "";
  if (!inquiryId) return null;
  const sender = typeof payload?.sender_name === "string" && payload.sender_name.trim() ? payload.sender_name.trim() : "A visitor";
  const topic = typeof payload?.topic === "string" && payload.topic.trim() ? payload.topic.trim() : "your services";
  return {
    id: row.id,
    inquiryId,
    title: "New Storefront Inquiry",
    description: `${sender} asked about ${topic}`,
    timestamp: row.created_at,
    unread: row.read_at === null,
  };
}

function escapeEmailHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function stripHeaderBreaks(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

function formatReceivedManila(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Manila",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date)} (Manila)`;
}

export function buildInquiryAlertEmail(input: InquiryAlertEmailInput): InquiryAlertEmail {
  const accent = input.accentColor && /^#[0-9A-Fa-f]{6}$/.test(input.accentColor.trim())
    ? input.accentColor.trim()
    : "#c35000";
  const businessName = stripHeaderBreaks(input.businessName) || "Your Fides workspace";
  const topic = stripHeaderBreaks(input.topic) || "General inquiry";
  const senderName = stripHeaderBreaks(input.senderName) || "Website visitor";
  const senderEmail = stripHeaderBreaks(input.senderEmail);
  const senderPhone = input.senderPhone ? stripHeaderBreaks(input.senderPhone) : "";
  const receivedLabel = formatReceivedManila(input.receivedAt);
  const baseUrl = input.siteUrl.replace(/\/$/, "");
  const query = input.inquiryId ? `?openInquiry=${encodeURIComponent(input.inquiryId)}` : "";
  const inboxUrl = `${baseUrl}/${encodeURIComponent(input.tenantSlug)}/dashboard/inquiries${query}`;
  const subject = `New storefront inquiry: ${topic}`;

  const phoneRow = senderPhone
    ? `<tr><td style="padding:6px 0;font-size:13px;color:#6d7580;width:96px;vertical-align:top;">Phone</td><td style="padding:6px 0;font-size:14px;color:#09101d;">${escapeEmailHtml(senderPhone)}</td></tr>`
    : "";

  const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
<body style="margin:0;padding:0;background:#ffffeb;font-family:Arial,Helvetica,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#ffffeb;padding:32px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 3px 14px rgba(44,58,75,0.08);">
          <tr>
            <td style="background:${accent};padding:22px 32px;">
              <span style="font-family:Georgia,'Times New Roman',serif;font-size:24px;color:#ffffff;">${escapeEmailHtml(businessName)}</span>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 32px;">
              <p style="margin:0 0 6px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${accent};">Storefront Inquiry</p>
              <h1 style="margin:0 0 18px;font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:32px;font-weight:400;color:#09101d;">${escapeEmailHtml(topic)}</h1>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 18px;border-top:1px solid #ebeff4;border-bottom:1px solid #ebeff4;padding:10px 0;">
                <tr><td style="padding:6px 0;font-size:13px;color:#6d7580;width:96px;vertical-align:top;">From</td><td style="padding:6px 0;font-size:14px;font-weight:600;color:#09101d;">${escapeEmailHtml(senderName)}</td></tr>
                <tr><td style="padding:6px 0;font-size:13px;color:#6d7580;width:96px;vertical-align:top;">Email</td><td style="padding:6px 0;font-size:14px;color:#09101d;"><a href="mailto:${encodeURIComponent(senderEmail)}" style="color:${accent};text-decoration:none;">${escapeEmailHtml(senderEmail)}</a></td></tr>
                ${phoneRow}
                <tr><td style="padding:6px 0;font-size:13px;color:#6d7580;width:96px;vertical-align:top;">Received</td><td style="padding:6px 0;font-size:14px;color:#2c3a4b;">${escapeEmailHtml(receivedLabel)}</td></tr>
              </table>
              <p style="margin:0 0 8px;font-size:13px;font-weight:700;color:#2c3a4b;">Message</p>
              <div style="margin:0 0 24px;padding:14px 16px;border-radius:10px;background:#f7f8fa;font-size:14px;line-height:22px;color:#2c3a4b;white-space:pre-wrap;">${escapeEmailHtml(input.message)}</div>
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 20px;">
                <tr>
                  <td style="border-radius:8px;background:${accent};">
                    <a href="${escapeEmailHtml(inboxUrl)}" target="_blank" style="display:inline-block;padding:12px 24px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:8px;">Open in Inquiries Inbox</a>
                  </td>
                </tr>
              </table>
              <p style="margin:0;font-size:12px;line-height:19px;color:#6d7580;">You can reply directly to this email to respond to ${escapeEmailHtml(senderName)}, or manage this message in your Fides dashboard.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    `New storefront inquiry for ${businessName}`,
    `Topic: ${topic}`,
    `From: ${senderName} <${senderEmail}>`,
    ...(senderPhone ? [`Phone: ${senderPhone}`] : []),
    `Received: ${receivedLabel}`,
    "",
    "Message:",
    input.message,
    "",
    `Open in Inquiries Inbox: ${inboxUrl}`,
  ].join("\n");

  return { subject, html, text, replyTo: senderEmail };
}
