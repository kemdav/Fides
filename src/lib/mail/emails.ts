import "server-only";
import { normalizeBrandColor as emailColor, colorLuminance as emailLuminance, readableForeground as emailForeground } from "@/lib/brand-colors";
import { tenantLoginPath } from "@/lib/tenant/login-path";
import { publicEnv } from "@/lib/env";
import { formatPeso, ID_TYPES } from "@/lib/registration/options";
import { sendMail } from "./mailer";

const systemEmailFonts = {
  body: "Mulish, 'Segoe UI', Arial, sans-serif",
  heading: "Ovo, Georgia, 'Times New Roman', serif",
};
const merchantEmailFonts = {
  body: "Inter, 'Segoe UI', Arial, sans-serif",
  heading: "'Playfair Display', Georgia, 'Times New Roman', serif",
};

function emailFontStylesheet(useMerchantFonts = false) {
  const families = (useMerchantFonts ? "family=Inter:wght@400;600;700&amp;" : "")
    + "family=Mulish:wght@400;600;700&amp;family=Ovo"
    + (useMerchantFonts ? "&amp;family=Playfair+Display" : "");
  return `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${families}&amp;display=swap">`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function emailContrast(a: string, b: string): number {
  const la = emailLuminance(a);
  const lb = emailLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Mixes `color` toward `target` (e.g. "#ffffff" for a tint, "#000000" for a shade). amount: 0 to 1. */
function emailMix(color: string, target: string, amount: number): string {
  const channel = (hex: string, start: number) =>
    Number.parseInt(hex.slice(start, start + 2), 16);
  return (
    "#" +
    [1, 3, 5]
      .map((start) =>
        Math.round(
          channel(color, start) * (1 - amount) +
            channel(target, start) * amount,
        )
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}

/** Darkens the accent just enough that white text and links on white pass 4.5:1 contrast. */
function emailStrongAccent(accent: string): string {
  let color = accent;
  for (let i = 0; i < 12 && emailContrast(color, "#ffffff") < 4.5; i++) {
    color = emailMix(color, "#000000", 0.08);
  }
  return color;
}

type StaffMessageRecipient = {
  name: string;
  merchant: string;
  typography?: string | null;
  colors: {
    brand: string | null;
    secondary: string | null;
    accent: string | null;
  };
};

export type RegistrationEmailBrand = Omit<StaffMessageRecipient, "name"> & {
  logoUrl: string | null;
  logoInitials: string | null;
};

export function staffInvitationMessage(input: StaffMessageRecipient & { invitationUrl: URL; signInUrl: URL }) {
  return renderStaffMessage({ ...input, url: input.invitationUrl, kind: "invitation" });
}

export function staffEmailVerificationMessage(input: StaffMessageRecipient & { verificationUrl: URL; minutesValid: number }) {
  return renderStaffMessage({ ...input, url: input.verificationUrl, kind: "verification" });
}

function renderStaffMessage(input: StaffMessageRecipient & { url: URL } & (
  | { kind: "invitation"; signInUrl: URL }
  | { kind: "verification"; minutesValid: number }
)) {
  const isInvitation = input.kind === "invitation";
  const label = isInvitation ? "Staff invitation" : "Email verification";
  const heading = isInvitation ? `Join ${input.merchant} on Fides` : "Verify your new email address";
  const preheader = isInvitation
    ? `${input.merchant} invited you to join their team on Fides. Accept within 7 days.`
    : `Confirm your new sign-in email for ${input.merchant}.`;
  const body = isInvitation
    ? `${input.merchant} has invited you to join their team. Accept the invitation to set up your staff account and get started.`
    : `A request was made to use this email address to sign in to ${input.merchant} on Fides. Verify the new address to finish the change.`;
  const button = isInvitation ? "Accept invitation" : "Verify Email";
  const expiry = isInvitation ? "This invitation expires in 7 days." : `This verification link expires in ${input.minutesValid} minutes.`;
  const closing = isInvitation
    ? "If you weren't expecting this invitation, you can safely ignore this email."
    : "If you weren't expecting this change, you can safely ignore this email. Your current sign-in email will stay active.";
  const steps = isInvitation
    ? [
        { text: "Accept your invitation using the button above." },
        { text: "Set up or sign in to your staff account." },
        { text: "Come back any time through the staff portal.", link: { label: "staff portal", url: input.signInUrl.toString() } },
      ]
    : [
        { text: "Open the verification page using the button above." },
        { text: "Enter your current Fides password." },
        { text: "Once verified, you'll be signed in and taken to your workspace dashboard." },
      ];

  return renderActionEmail({
    brandName: input.merchant,
    name: input.name,
    colors: input.colors,
    typography: input.typography,
    subject: isInvitation ? `${input.merchant} invited you to join their team on Fides` : "Verify your new Fides email address",
    label,
    heading,
    preheader,
    body: [body],
    action: { label: button, url: input.url.toString() },
    note: expiry,
    steps,
    closing,
  });
}

type EmailDetailSection = {
  title: string;
  rows: readonly (readonly [label: string, value: string])[];
};

type ActionEmail = {
  brandName?: string;
  header?: "fides-wordmark";
  wordmarkAccent?: boolean;
  useMerchantPalette?: boolean;
  logoUrl?: string | null;
  logoInitials?: string | null;
  name?: string;
  colors?: StaffMessageRecipient["colors"];
  typography?: string | null;
  subject: string;
  label: string;
  heading: string;
  preheader: string;
  body: string[];
  action?: { label: string; url: string } | { code: string; boxed?: boolean };
  /** a picture attached to the message, with the text that stands in for it */
  image?: { cid: string; alt: string; caption: string; code: string };
  note?: string;
  details?: EmailDetailSection[];
  steps?: { text: string; link?: { label: string; url: string } }[];
  nextMessage?: string;
  closing: string;
  footer?: string;
  unsubscribe?: { label: string; url: string };
};

export function renderActionEmail(input: ActionEmail) {
  const { label, heading, preheader, body, action, note, details = [], steps = [], nextMessage, closing } = input;
  const brandName = input.brandName ?? "Fides";
  const brand = emailColor(input.colors?.brand ?? null, "#ffffeb");
  const secondary = emailColor(input.colors?.secondary ?? null, "#09101d");
  const accent = emailColor(input.colors?.accent ?? null, "#c35000");

  // One accent family drives the whole email so every colored element feels related.
  const strong = emailStrongAccent(accent); // button, links, labels (always readable with white)
  const headerSurface = input.useMerchantPalette ? secondary : emailMix(accent, "#ffffff", 0.9);
  const panel = emailMix(accent, "#ffffff", 0.95); // steps panel + footer
  const line = emailMix(accent, "#ffffff", 0.82); // dividers, step badges
  const outline = emailMix(accent, "#ffffff", 0.55); // card + panel outline (clearly visible)

  const surface = "#ffffff";
  const pageBackground = input.useMerchantPalette || emailLuminance(brand) > 0.85 ? brand : "#f6f7f9";
  const headingColor = emailForeground(surface, secondary);
  const bodyText = input.useMerchantPalette ? headingColor : "#374151";
  const mutedText = input.useMerchantPalette
    ? emailForeground(surface, emailMix(headingColor, surface, 0.25))
    : "#6b7280";
  const headerText = input.useMerchantPalette ? emailForeground(headerSurface, headingColor) : "#111827";
  const panelText = input.useMerchantPalette ? emailForeground(panel, mutedText) : bodyText;
  const panelMutedText = input.useMerchantPalette ? panelText : mutedText;
  const footerText = input.useMerchantPalette ? emailForeground(panel, strong) : "#c35000";
  const codeSurface = input.useMerchantPalette ? accent : panel;
  const codeText = input.useMerchantPalette ? emailForeground(codeSurface, secondary) : strong;
  const labelText = input.useMerchantPalette ? emailForeground(headerSurface, strong) : strong;
  const nextMessageTypography = `font-size:15px;line-height:24px;color:${bodyText};`;

  const initial = escapeHtml(
    (input.logoInitials?.trim() || Array.from(brandName.trim())[0] || "F").toUpperCase(),
  );
  const greeting = input.name ? `Hi ${input.name},` : null;
  const merchant = escapeHtml(brandName);
  const logoUrl = input.logoUrl?.trim();
  const linkAction = action && "url" in action ? action : null;
  const codeAction = action && "code" in action ? action : null;
  const actionUrl = linkAction ? escapeHtml(linkAction.url) : null;

  const useMerchantFonts = input.typography === "Playfair + Inter";
  const { body: font, heading: serif } = useMerchantFonts ? merchantEmailFonts : systemEmailFonts;
  const merchantLogo = logoUrl && /^https?:\/\//i.test(logoUrl)
    ? `<img src="${escapeHtml(logoUrl)}" alt="${merchant} logo" width="44" height="44" style="display:block;width:44px;height:44px;border-radius:10px;background-color:#ffffff;object-fit:contain;">`
    : `<div style="width:44px;height:44px;line-height:44px;border-radius:10px;background-color:${strong};color:#ffffff;font-family:${serif};font-size:22px;font-weight:bold;text-align:center;">${initial}</div>`;

  const step = (n: number, content: string, last = false) =>
    `<tr>
      <td valign="top" style="width:36px;padding:0 0 ${last ? 0 : 14}px;">
        <div style="width:24px;height:24px;line-height:24px;border-radius:12px;background-color:${line};color:${strong};font-family:${font};font-size:12px;font-weight:700;text-align:center;">${n}</div>
      </td>
      <td valign="top" style="padding:2px 0 ${last ? 0 : 14}px;font-family:${font};font-size:14px;line-height:21px;color:${panelText};">${content}</td>
    </tr>`;

  const codeMarkup = !codeAction ? "" : codeAction.boxed
    ? `<table role="presentation" align="center" cellspacing="0" cellpadding="0" border="0" style="margin:0 auto;">
         <tr>${Array.from(codeAction.code, (digit) =>
           `<td align="center" valign="middle" width="36" height="36" style="width:36px;height:36px;border:1px solid ${outline};border-radius:6px;background-color:${codeSurface};color:${codeText};font-family:Courier,monospace;font-size:26px;line-height:36px;font-weight:700;text-align:center;">${escapeHtml(digit)}</td>`
         ).join('<td width="6" style="width:6px;font-size:0;line-height:0;">&nbsp;</td>')}</tr>
       </table>`
    : `<p style="display:inline-block;margin:0;padding:14px 24px;border:1px solid ${outline};border-radius:8px;background-color:${panel};font-family:Courier,monospace;font-size:26px;letter-spacing:6px;font-weight:700;color:${strong};">${escapeHtml(codeAction.code)}</p>`;

  return {
    subject: input.subject,
    text: [
      ...(greeting ? [greeting, ""] : []),
      ...body.flatMap((paragraph) => [paragraph, ""]),
      ...(linkAction ? [linkAction.label, linkAction.url, ""] : codeAction ? [`Code: ${codeAction.code}`, ""] : []),
      ...(note ? [note, ""] : []),
      ...(input.image ? [input.image.caption, input.image.code, ""] : []),
      ...details.flatMap(({ title, rows }) => [title, ...rows.map(([key, value]) => `${key}: ${value}`), ""]),
      ...(steps.length ? [
        "What happens next:",
        ...steps.flatMap(({ text, link }, index) => [`${index + 1}. ${text}`, ...(link ? [link.url] : [])]),
        "",
      ] : []),
      ...(nextMessage ? [nextMessage, ""] : []),
      closing,
      ...(input.unsubscribe ? ["", `${input.unsubscribe.label}: ${input.unsubscribe.url}`] : []),
      "",
      input.footer ?? "Powered by Fides",
    ].join("\n"),

    html: `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="x-apple-disable-message-reformatting">
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <title>${escapeHtml(label)}</title>
  ${emailFontStylesheet(useMerchantFonts)}
  <style>
    body { margin:0; padding:0; -webkit-text-size-adjust:100%; -ms-text-size-adjust:100%; }
    table { border-collapse:separate; }
    img { border:0; }
    @media only screen and (max-width:600px) {
      .outer { padding:16px 12px !important; }
      .px { padding-left:20px !important; padding-right:20px !important; }
      .h1 { font-size:23px !important; line-height:30px !important; }
      .btn-table { width:100% !important; }
      .btn { display:block !important; padding:16px 20px !important; text-align:center !important; }
      .panel-pad { padding:18px 16px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:${pageBackground};">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">
    ${escapeHtml(preheader)}&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;
  </div>

  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:${pageBackground};">
    <tr>
      <td class="outer" align="center" style="padding:32px 16px;">

        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:${surface};border:1px solid ${outline};border-radius:14px;box-shadow:0 6px 20px rgba(17,24,39,0.10),0 1px 3px rgba(17,24,39,0.08);">

          <!-- Sender identity -->
          <tr>
            <td class="px" style="background-color:${headerSurface};border-bottom:1px solid ${outline};border-radius:13px 13px 0 0;padding:20px 32px;">
              ${input.header === "fides-wordmark" ? `
              <div style="font-family:${systemEmailFonts.heading};font-size:38px;line-height:44px;color:${input.wordmarkAccent ? accent : headingColor};">Fides</div>
              <div style="padding-top:4px;font-family:${font};font-size:12px;line-height:18px;letter-spacing:0.6px;text-transform:uppercase;color:${labelText};">${escapeHtml(label)}</div>
              ` : `
              <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td valign="middle" style="padding-right:14px;">
                    ${merchantLogo}
                  </td>
                  <td valign="middle" style="font-family:${font};">
                    <div style="font-family:${serif};font-size:20px;line-height:24px;color:${headerText};">${merchant}</div>
                    <div style="font-size:12px;line-height:18px;letter-spacing:0.6px;text-transform:uppercase;color:${labelText};">${escapeHtml(label)}</div>
                  </td>
                </tr>
              </table>`}
            </td>
          </tr>

          <!-- Message + button -->
          <tr>
            <td class="px" style="padding:32px 32px 8px;font-family:${font};">
              <h1 class="h1" style="margin:0 0 14px;font-family:${serif};font-size:26px;line-height:34px;font-weight:normal;color:${headingColor};">${escapeHtml(heading)}</h1>
              ${greeting ? `<p style="margin:0 0 6px;font-size:15px;line-height:24px;color:${bodyText};">${escapeHtml(greeting)}</p>` : ""}
              ${body.map((paragraph, index) => `<p style="margin:0 0 ${index === body.length - 1 ? 26 : 12}px;font-size:15px;line-height:24px;color:${bodyText};">${escapeHtml(paragraph)}</p>`).join("")}
              ${linkAction ? `
              <table class="btn-table" role="presentation" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td bgcolor="${strong}" style="border-radius:8px;background-color:${strong};">
                    <a class="btn" href="${actionUrl}" target="_blank" style="display:inline-block;padding:14px 28px;font-family:${font};font-size:15px;line-height:20px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:8px;">${escapeHtml(linkAction.label)}</a>
                  </td>
                </tr>
              </table>` : codeMarkup}
              ${note ? `<p style="font-size:13px;line-height:20px;color:${mutedText};${codeAction?.boxed ? "margin:10px 0 0;text-align:center;" : "margin:14px 0 0;"}">${escapeHtml(note)}</p>` : ""}
            </td>
          </tr>

          ${input.image ? `
          <tr>
            <td class="px" align="center" style="padding:20px 32px 0;font-family:${font};">
              <img src="cid:${escapeHtml(input.image.cid)}" width="180" height="180" alt="${escapeHtml(input.image.alt)}" style="display:block;margin:0 auto;width:180px;height:180px;">
              <p style="margin:10px 0 4px;font-size:13px;line-height:20px;color:#374151;">${escapeHtml(input.image.caption)}</p>
              <p style="margin:0;font-family:Courier,monospace;font-size:13px;line-height:20px;word-break:break-all;color:${headingColor};">${escapeHtml(input.image.code)}</p>
            </td>
          </tr>` : ""}

          ${details.map(({ title, rows }) => `
          <tr>
            <td class="px" style="padding:16px 32px 0;font-family:${font};">
              <table width="100%" cellspacing="0" cellpadding="0" border="0" style="border:1px solid ${outline};border-radius:10px;">
                <caption style="padding:10px 0;text-align:left;font-size:15px;font-weight:700;color:${headingColor};">${escapeHtml(title)}</caption>
                ${rows.map(([key, value], index) => {
                  const border = index ? `border-top:1px solid ${line};` : "";
                  return `<tr>
                    <th scope="row" width="40%" valign="top" style="${border}padding:9px 12px;text-align:left;font-size:13px;line-height:19px;font-weight:600;color:${bodyText};">${escapeHtml(key)}</th>
                    <td valign="top" style="${border}padding:9px 12px;font-size:13px;line-height:19px;color:${headingColor};overflow-wrap:anywhere;word-break:break-word;">${escapeHtml(value)}</td>
                  </tr>`;
                }).join("")}
              </table>
            </td>
          </tr>`).join("")}

          ${steps.length ? `
          <!-- What happens next -->
          <tr>
            <td class="px" style="padding:24px 32px 0;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:${panel};border:1px solid ${outline};border-radius:10px;">
                <tr>
                  <td class="panel-pad" style="padding:20px 22px;">
                    <p style="margin:0 0 14px;font-family:${font};font-size:12px;line-height:18px;font-weight:700;letter-spacing:0.6px;text-transform:uppercase;color:${panelMutedText};">What happens next</p>
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                      ${steps.map(({ text, link }, index) => {
                        const content = escapeHtml(text);
                        const html = link
                          ? content.replace(escapeHtml(link.label), () => `<a href="${escapeHtml(link.url)}" style="color:${strong};font-weight:600;text-decoration:underline;">${escapeHtml(link.label)}</a>`)
                          : content;
                        return step(index + 1, html, index === steps.length - 1);
                      }).join("")}
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          ` : ""}

          <!-- Fallback link + safety note -->
          <tr>
            <td class="px" style="padding:24px 32px 32px;font-family:${font};">
              ${actionUrl ? `<p style="margin:0 0 4px;font-size:12px;line-height:18px;color:${mutedText};">Button not working? Paste this link into your browser:</p>
              <p style="margin:0 0 18px;font-size:12px;line-height:18px;word-break:break-all;overflow-wrap:anywhere;"><a href="${actionUrl}" style="color:${strong};text-decoration:underline;">${actionUrl}</a></p>` : ""}
              ${nextMessage ? `<p style="margin:0 0 12px;${nextMessageTypography}">${escapeHtml(nextMessage)}</p>` : ""}
              <p style="margin:0;${nextMessage ? nextMessageTypography : `font-size:12px;line-height:18px;color:${mutedText};`}">${escapeHtml(closing)}</p>
              ${input.unsubscribe ? `<p style="margin:12px 0 0;font-size:12px;line-height:18px;"><a href="${escapeHtml(input.unsubscribe.url)}" style="color:${strong};text-decoration:underline;">${escapeHtml(input.unsubscribe.label)}</a></p>` : ""}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td align="center" style="background-color:${panel};border-top:1px solid ${outline};border-radius:0 0 13px 13px;padding:18px 24px;font-family:${systemEmailFonts.body};font-size:13px;line-height:normal;color:${footerText};">
              ${input.footer ? escapeHtml(input.footer) : `Powered by <span style="font-family:${systemEmailFonts.heading};font-weight:400;">Fides</span>`}
            </td>
          </tr>
        </table>

      </td>
    </tr>
  </table>
</body>
</html>`,
  };
}

/** the sign-in page of one business: owners, staff and customers all sign in there */
export function loginUrl(workspace: string): string {
  return `${publicEnv.siteUrl.replace(/\/$/, "")}${tenantLoginPath(workspace)}`;
}

/** Sent after the application and verification documents have been saved. */
export async function sendSubmissionEmail(input: {
  to: string;
  ownerName: string;
  accountName: string;
  phone?: string;
  dateOfBirth: string;
  idType: string;
  businessName: string;
  businessType: string;
  establishedYear: string;
  streetAddress: string;
  barangay: string;
  city: string;
  province: string;
  zipCode: string;
  requestedSlug?: string;
  planName: string;
  planPrice: number;
  billingCycle: string;
  referenceCode: string;
}) {
  const accountRows: EmailDetailSection["rows"] = [
    ["Business email", input.to],
    ...(input.accountName !== input.ownerName ? [["Account name", input.accountName] as const] : []),
    ...(input.phone ? [["Contact phone", input.phone] as const] : []),
    ["Terms of Service and Privacy Policy", "Accepted"],
    ["Accuracy and consent", "Confirmed"],
  ];
  const date = new Date(`${input.dateOfBirth}T00:00:00Z`);
  const dateOfBirth = Number.isNaN(date.getTime()) ? input.dateOfBirth : date.toLocaleDateString("en-US", {
    month: "long", day: "numeric", year: "numeric", timeZone: "UTC",
  });
  return sendMail({
    to: input.to,
    allowTestRecipientRedirect: false,
    ...renderActionEmail({
      name: input.ownerName,
      header: "fides-wordmark",
      wordmarkAccent: true,
      label: "Account application",
      subject: "Your Fides account request has been submitted",
      heading: "Account request submitted",
      preheader: "We received your Fides account request.",
      body: [`We received the account request and verification documents for ${input.businessName}.`],
      note: `Application reference: ${input.referenceCode}`,
      details: [
        { title: "Account details", rows: accountRows },
        { title: "Identity verification", rows: [
          ["Owner’s legal name", input.ownerName],
          ["Date of birth", dateOfBirth],
          ["ID type", ID_TYPES.find(({ value }) => value === input.idType)?.label ?? input.idType],
        ] },
        { title: "Business information", rows: [
          ["Business name", input.businessName],
          ["Business type", input.businessType],
          ["Established year", input.establishedYear],
          ["Street address", input.streetAddress],
          ["Barangay", input.barangay],
          ["City", input.city],
          ["Province", input.province],
          ["ZIP code", input.zipCode],
          ...(input.requestedSlug ? [["Requested subdomain", input.requestedSlug] as const] : []),
        ] },
        { title: "Subscription package", rows: [
          ["Plan", input.planName],
          ["Price", formatPeso(input.planPrice)],
          ["Billing cycle", input.billingCycle],
        ] },
      ],
      nextMessage: "Our team will review your application and email you when a decision is made.",
      closing: "Thank you for choosing Fides.",
      footer: `© ${new Date().getUTCFullYear()} Fides. All rights reserved.`,
    }),
  });
}

/** Sent when the administrator approves the application. */
export async function sendApprovalEmail(input: {
  /** the business slug, for the sign-in link */
  workspace: string;
  to: string;
  ownerName: string;
  businessName: string;
  planName: string;
  planPrice: number;
  referenceCode: string;
}) {
  return sendMail({
    to: input.to,
    ...renderActionEmail({
      name: input.ownerName,
      header: "fides-wordmark",
      label: "Account application",
      subject: "Your Fides account has been approved",
      heading: "Account approved",
      preheader: "Your account has been approved. You can now sign in.",
      body: [`Your Fides account for ${input.businessName} has been approved.`],
      action: { label: "Log in to Fides", url: loginUrl(input.workspace) },
      note: `Application reference: ${input.referenceCode}`,
      steps: [
        { text: "Sign in with the email address and password you used to apply." },
        { text: "Open your merchant dashboard to set up your workspace." },
      ],
      closing: "Thank you for choosing Fides.",
    }),
  });
}

export function registerUrl(): string {
  return `${publicEnv.siteUrl.replace(/\/$/, "")}/register`;
}

export async function sendChangesRequestedEmail(input: {
  to: string;
  ownerName: string;
  businessName: string;
  documents: string[];
  /** business details the applicant is asked to correct */
  details: string[];
  note: string | null;
  url: string;
  days: number;
  referenceCode: string;
}) {
  return sendMail({
    to: input.to,
    allowTestRecipientRedirect: false,
    ...renderActionEmail({
      name: input.ownerName,
      header: "fides-wordmark",
      label: "Account application",
      subject: "Your Fides application needs an update",
      heading: "An update is needed",
      preheader: "Send what we asked for to continue your application.",
      body: [
        `We reviewed the application for ${input.businessName} and need an update.`,
        ...(input.documents.length ? [`Documents to upload: ${input.documents.join(", ")}.`] : []),
        ...(input.details.length ? [`Business details to correct: ${input.details.join(", ")}.`] : []),
        ...(input.note ? [`Message from our team: ${input.note}`] : []),
      ],
      action: { label: "Update your application", url: input.url },
      note: `This private link works once and expires in ${input.days} days. Do not forward it. Application reference: ${input.referenceCode}`,
      closing: "Thank you for choosing Fides.",
    }),
  });
}

/** Sent when the administrator rejects the application. */
export async function sendRejectionEmail(input: {
  to: string;
  ownerName: string;
  businessName: string;
  reason: string;
}) {
  return sendMail({
    to: input.to,
    ...renderActionEmail({
      name: input.ownerName,
      header: "fides-wordmark",
      label: "Account application",
      subject: "Your Fides account request was not approved",
      heading: "Account request not approved",
      preheader: "We've reviewed your Fides account request.",
      body: [
        `We could not approve the account request for ${input.businessName}.`,
        `Reason: ${input.reason}`,
      ],
      action: { label: "Create a new account", url: registerUrl() },
      steps: [
        { text: "Review the reason above and make the necessary corrections." },
        { text: "Submit a new application. You can use the same email address." },
      ],
      closing: "Thank you for applying to Fides.",
    }),
  });
}

export async function sendRegistrationCodeEmail(input: { to: string; code: string; minutesValid: number; brand?: RegistrationEmailBrand }) {
  const { brand } = input;
  return sendMail({
    to: input.to,
    allowTestRecipientRedirect: !brand,
    ...renderActionEmail({
      ...(brand
        ? {
            brandName: brand.merchant,
            logoUrl: brand.logoUrl,
            logoInitials: brand.logoInitials,
            colors: brand.colors,
            typography: brand.typography,
            useMerchantPalette: true,
          }
        : { header: "fides-wordmark", wordmarkAccent: true }),
      label: "Email verification",
      subject: `Verify your email for ${brand?.merchant ?? "Fides"}`,
      heading: "Verify your email address",
      preheader: brand ? `Enter this code to finish creating your account with ${brand.merchant}.` : "Enter this code to continue your Fides application.",
      body: [brand ? `Use this code to confirm your email address and finish creating your account with ${brand.merchant}.` : "Use the verification code below to confirm your business email address."],
      action: { code: input.code, boxed: true },
      note: `This code expires in ${input.minutesValid} minutes.`,
      steps: brand ? [{ text: "Return to registration and enter the six-digit code." }] : [
        { text: "Return to your Fides application and enter the six-digit code." },
        { text: "Once your code is verified, you’ll continue to identity verification automatically." },
      ],
      closing: "If you did not request this code, you can safely ignore this email.",
      footer: `© ${new Date().getUTCFullYear()} Fides. All rights reserved.`,
    }),
  });
}

/** a customer proving their address while making an account with one business */
export async function sendCustomerSignupCodeEmail(input: { to: string; code: string; minutesValid: number; businessName: string }) {
  return sendMail({
    to: input.to,
    ...renderActionEmail({
      label: input.businessName,
      subject: `Your ${input.businessName} account code`,
      heading: "Verify your email address",
      preheader: "Enter this code to finish creating your account.",
      body: [`Use the code below to finish creating your account with ${input.businessName}.`],
      action: { code: input.code, boxed: true },
      note: `This code expires in ${input.minutesValid} minutes.`,
      closing: "If you did not ask for this code, you can safely ignore this email.",
    }),
  });
}

/** Sent by the Forgot Password flow with a 4-character code. */
export async function sendPasswordResetCodeEmail(input: {
  to: string;
  code: string;
  minutesValid: number;
}) {
  return sendMail({
    to: input.to,
    ...renderActionEmail({
      label: "Account recovery",
      subject: `${input.code} is your Fides password reset code`,
      heading: "Password reset code",
      preheader: `Your Fides password reset code is ${input.code}.`,
      body: ["We received a request to reset the password for your Fides account."],
      action: { code: input.code },
      note: `This code expires in ${input.minutesValid} minutes.`,
      steps: [
        { text: "Enter the code in the Fides password reset window." },
        { text: "Choose a new password and use it the next time you sign in." },
      ],
      closing: "If you did not request this, you can safely ignore this email.",
    }),
  });
}

export async function sendBillingReminderEmail(input: {
  /** the business slug, for the sign-in link */
  workspace: string;
  to: string;
  ownerName: string;
  businessName: string;
  planName: string;
  planPrice: number;
  billingDate: string;
}) {
  return sendMail({
    to: input.to,
    ...renderActionEmail({
      name: input.ownerName,
      label: "Subscription billing",
      subject: `Fides billing reminder for ${input.businessName}`,
      heading: "Your subscription renews soon",
      preheader: `Your ${input.planName} subscription renews on ${input.billingDate}.`,
      body: [`The ${input.planName} subscription for ${input.businessName} renews on ${input.billingDate} at ${formatPeso(input.planPrice)} per month.`],
      action: { label: "Log in to Fides", url: loginUrl(input.workspace) },
      steps: [{ text: "Sign in to view your Fides account." }],
      closing: "If you have any questions about your subscription, reply to this email.",
    }),
  });
}

export async function sendPlanPriceEmail(input: {
  /** the business slug, for the sign-in link */
  workspace: string;
  to: string;
  ownerName: string;
  businessName: string;
  planName: string;
  oldPrice: string;
  newPrice: string;
  /** the date of the next invoice, when known */
  from: string | null;
}) {
  const start = input.from ? `your next invoice on ${input.from}` : "your next invoice";
  return sendMail({
    to: input.to,
    ...renderActionEmail({
      name: input.ownerName,
      label: "Subscription billing",
      subject: `The ${input.planName} plan price is changing`,
      heading: "Your plan price is changing",
      preheader: `${input.planName} will be ${input.newPrice} per month from ${start}.`,
      body: [
        `The ${input.planName} plan for ${input.businessName} changes from ${input.oldPrice} to ${input.newPrice} per month.`,
        `The new price starts with ${start}. Invoices already issued stay as they are.`,
      ],
      action: { label: "Log in to Fides", url: loginUrl(input.workspace) },
      steps: [{ text: "Sign in to view your plan or switch to another one." }],
      closing: "If you have any questions about your subscription, reply to this email.",
    }),
  });
}

export async function sendAppointmentEventEmail(input: {
  to: string;
  recipientName: string | null;
  businessName: string;
  event: "created" | "rescheduled" | "cancelled";
  customerName: string;
  staffName: string;
  startsAt: string;
  endsAt: string;
  timezone: string;
}): Promise<void> {
  const eventCopy = {
    created: { subject: "New appointment booked", heading: "A new appointment was booked" },
    rescheduled: { subject: "Appointment rescheduled", heading: "An appointment was rescheduled" },
    cancelled: { subject: "Appointment cancelled", heading: "An appointment was cancelled" },
  }[input.event];
  const schedule = new Intl.DateTimeFormat("en-US", {
    timeZone: input.timezone,
    dateStyle: "long",
    timeStyle: "short",
  }).format(new Date(input.startsAt));
  const endTime = new Intl.DateTimeFormat("en-US", {
    timeZone: input.timezone,
    timeStyle: "short",
  }).format(new Date(input.endsAt));

  const message = renderActionEmail({
    brandName: input.businessName,
    name: input.recipientName ?? undefined,
    useMerchantPalette: true,
    subject: `${input.businessName}: ${eventCopy.subject}`,
    label: "Appointment update",
    heading: eventCopy.heading,
    preheader: `${input.customerName}'s appointment details`,
    body: [`${input.customerName}'s appointment was ${input.event}.`],
    details: [{
      title: "Appointment details",
      rows: [
        ["Customer", input.customerName],
        ["Assigned staff", input.staffName],
        ["Date and time", `${schedule} to ${endTime} (${input.timezone})`],
      ],
    }],
    closing: "This is an automated appointment update from your Fides workspace.",
  });

  await sendMail({ to: input.to, ...message });
}

export type AppointmentMessage = {
  name: string | null;
  merchant: string;
  typography: string | null;
  colors: StaffMessageRecipient["colors"];
  subject: string;
  label: string;
  heading: string;
  body: string;
  rows: [string, string][];
  /** the one-time check-in code, only for a confirmed booking */
  checkInCode: string | null;
  action: { label: string; url: string };
  closing: string;
  unsubscribe?: { label: string; url: string };
};

export const CHECK_IN_IMAGE_ID = "fides-check-in";

/** every appointment email, in the business's own colours */
export function appointmentMessage(input: AppointmentMessage) {
  return renderActionEmail({
    brandName: input.merchant,
    name: input.name ?? undefined,
    colors: input.colors,
    typography: input.typography,
    subject: input.subject,
    label: input.label,
    heading: input.heading,
    preheader: input.body,
    body: [input.body],
    action: input.action,
    image: input.checkInCode
      ? { cid: CHECK_IN_IMAGE_ID, alt: "Check-in QR code", caption: "Show this at the front desk. It works for one check-in.", code: input.checkInCode }
      : undefined,
    details: input.rows.length ? [{ title: "Appointment details", rows: input.rows }] : [],
    closing: input.closing,
    unsubscribe: input.unsubscribe,
  });
}
