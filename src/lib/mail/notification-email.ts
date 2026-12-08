import "server-only";
import { toBuffer } from "qrcode";
import { publicEnv } from "@/lib/env";
import { appointmentMessage, CHECK_IN_IMAGE_ID, renderActionEmail } from "./emails";
import type { AppointmentMessage } from "./emails";
import { sendMail } from "./mailer";
import type { MailMessage, MailResult } from "./types";

/** someone without an account has no settings to change, so no link to offer */
type Unsubscribe = { page: string; oneClick: string } | null;

export type NoticeEmail = {
  to: string;
  name: string | null;
  businessName: string;
  title: string;
  description: string;
  path: string;
  guest: boolean;
  unsubscribe: Unsubscribe;
};

const SETTINGS_NOTE = "You can change which emails you get in Notification settings, under the bell.";

const siteLink = (path: string): string => `${publicEnv.siteUrl.replace(/\/$/, "")}${path}`;

// lets a mail app offer its own unsubscribe button (rfc 8058)
const unsubscribeHeaders = (unsubscribe: Unsubscribe): MailMessage["headers"] =>
  unsubscribe ? { "List-Unsubscribe": `<${unsubscribe.oneClick}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } : undefined;

const unsubscribeLine = (unsubscribe: Unsubscribe): { label: string; url: string } | undefined =>
  unsubscribe ? { label: "Stop emails like this one", url: unsubscribe.page } : undefined;

const closingFor = (guest: boolean, businessName: string, canManage = false): string => {
  if (!guest) return SETTINGS_NOTE;
  const why = `You got this because you booked with ${businessName}.`;
  return canManage ? `${why} The button opens your booking, where you can move or cancel it. Keep this email private.` : why;
};

const actionFor = (guest: boolean, businessName: string, path: string, managePath: string | null = null): { label: string; url: string } => ({
  label: managePath ? "Manage booking" : guest ? `Visit ${businessName}` : "Open Fides",
  url: siteLink(managePath ?? path),
});

/** the email copy of a notification */
export function sendNotificationEmail(input: NoticeEmail): Promise<MailResult> {
  return sendMail({
    to: input.to,
    headers: unsubscribeHeaders(input.unsubscribe),
    ...renderActionEmail({
      name: input.name ?? undefined,
      label: input.businessName,
      subject: `${input.title} - ${input.businessName}`,
      heading: input.title,
      preheader: input.description,
      body: [input.description],
      action: actionFor(input.guest, input.businessName, input.path),
      closing: closingFor(input.guest, input.businessName),
      unsubscribe: unsubscribeLine(input.unsubscribe),
    }),
  });
}

export type AppointmentEmail = Pick<AppointmentMessage, "name" | "label" | "heading" | "body" | "rows" | "checkInCode" | "colors" | "typography"> & {
  to: string;
  businessName: string;
  path: string;
  /** the private page where this booking can be moved or cancelled, while that still makes sense */
  managePath: string | null;
  guest: boolean;
  unsubscribe: Unsubscribe;
};

export async function sendAppointmentEmail(input: AppointmentEmail): Promise<MailResult> {
  const qr = input.checkInCode ? await toBuffer(input.checkInCode, { width: 360, margin: 1 }) : null;
  return sendMail({
    to: input.to,
    headers: unsubscribeHeaders(input.unsubscribe),
    attachments: qr ? [{ filename: "check-in-code.png", cid: CHECK_IN_IMAGE_ID, content: qr }] : undefined,
    ...appointmentMessage({
      name: input.name,
      merchant: input.businessName,
      typography: input.typography,
      colors: input.colors,
      subject: `${input.heading} - ${input.businessName}`,
      label: input.label,
      heading: input.heading,
      body: input.body,
      rows: input.rows,
      checkInCode: input.checkInCode,
      action: actionFor(input.guest, input.businessName, input.path, input.managePath),
      closing: closingFor(input.guest, input.businessName, Boolean(input.managePath)),
      unsubscribe: unsubscribeLine(input.unsubscribe),
    }),
  });
}
