import "server-only";
import { publicEnv } from "@/lib/env";
import { renderActionEmail } from "./emails";
import { sendMail } from "./mailer";
import type { MailResult } from "./types";

export type NoticeEmail = {
  to: string;
  name: string | null;
  businessName: string;
  title: string;
  description: string;
  path: string;
  unsubscribe: { page: string; oneClick: string };
};

/** the email copy of a notification */
export function sendNotificationEmail(input: NoticeEmail): Promise<MailResult> {
  return sendMail({
    to: input.to,
    // lets a mail app offer its own unsubscribe button (rfc 8058)
    headers: { "List-Unsubscribe": `<${input.unsubscribe.oneClick}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
    ...renderActionEmail({
      name: input.name ?? undefined,
      label: input.businessName,
      subject: `${input.title} - ${input.businessName}`,
      heading: input.title,
      preheader: input.description,
      body: [input.description],
      action: { label: "Open Fides", url: `${publicEnv.siteUrl.replace(/\/$/, "")}${input.path}` },
      closing: "You can change which emails you get in Notification settings, under the bell.",
      unsubscribe: { label: "Stop emails like this one", url: input.unsubscribe.page },
    }),
  });
}
