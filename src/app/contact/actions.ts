"use server";

import { saveSupportMessage } from "@/features/support/service";
import { getServerEnv } from "@/lib/env";
import { checkFormToken, issueFormToken } from "@/lib/form-token";
import { logError } from "@/lib/log";
import { isMailConfigured, sendMail } from "@/lib/mail/mailer";
import { limitByClient, MINUTES } from "@/lib/rate-limit";

export type ContactState = {
  status: "idle" | "error" | "sent";
  message?: string;
  values: { name: string; email: string; topic: string; message: string };
  fieldErrors?: Partial<Record<"name" | "email" | "message", string>>;
};

const escapeHtml = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** the time stamp the form sends back, so a message posted without opening the page is refused */
export async function issueContactToken(): Promise<string> {
  return issueFormToken();
}

export async function submitContact(_previous: ContactState, formData: FormData): Promise<ContactState> {
  const values = {
    name: String(formData.get("name") ?? "").trim().slice(0, 120),
    email: String(formData.get("email") ?? "").trim().slice(0, 200),
    topic: String(formData.get("topic") ?? "General").trim().slice(0, 60),
    message: String(formData.get("message") ?? "").trim().slice(0, 2000),
  };

  // hidden field that real visitors never fill in; bots do
  if (String(formData.get("website") ?? "")) return { status: "sent", values: { name: "", email: "", topic: "General", message: "" } };
  // a person needs a few seconds to write a message. a script posting at once gets the same answer as the honeypot
  const token = checkFormToken(String(formData.get("formToken") ?? ""), { minMs: 3_000, maxMs: 2 * 60 * 60_000 });
  if (token === "too-fast") return { status: "sent", values: { name: "", email: "", topic: "General", message: "" } };
  if (token !== "ok") return { status: "error", values, message: "This page was open for a long time. Please reload it and send your message again." };
  if (await limitByClient("contact", { limit: 5, windowMs: 10 * MINUTES })) {
    return { status: "error", values, message: "Too many messages. Please wait a few minutes and try again." };
  }

  const fieldErrors: NonNullable<ContactState["fieldErrors"]> = {};
  if (!values.name) fieldErrors.name = "Enter your name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) fieldErrors.email = "Enter a valid email address.";
  if (values.message.length < 10) fieldErrors.message = "Tell us a little more (at least 10 characters).";
  if (Object.keys(fieldErrors).length) return { status: "error", values, fieldErrors };

  // the inbox in the admin portal is the record. the email below is only a nudge, so a mail failure does not lose the message
  try {
    await saveSupportMessage(values);
  } catch (error) {
    logError("contact.save", error);
    return { status: "error", values, message: "Something went wrong sending your message. Please try again." };
  }

  const inbox = getServerEnv().MAIL_FROM_EMAIL;
  if (inbox && isMailConfigured()) {
    await sendMail({
      to: inbox,
      replyTo: values.email,
      subject: `[Fides contact] ${values.topic} from ${values.name}`,
      text: `From: ${values.name} <${values.email}>\nTopic: ${values.topic}\n\n${values.message}`,
      html: `<p><strong>${escapeHtml(values.name)}</strong> &lt;${escapeHtml(values.email)}&gt;<br/>Topic: ${escapeHtml(values.topic)}</p><p style="white-space:pre-wrap">${escapeHtml(values.message)}</p>`,
    }).catch((error) => logError("contact.notify", error));
  }
  return { status: "sent", values: { name: "", email: "", topic: "General", message: "" } };
}
