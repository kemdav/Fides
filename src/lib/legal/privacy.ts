import type { LegalDocument } from "./types.ts";
import { legalEntity } from "./entity.ts";
import { legalUpdatedLabel } from "./types.ts";

export const privacyPolicy: LegalDocument = {
  title: "Privacy Policy",
  description:
    "How Fides collects, uses, shares and protects personal information, and the rights you have under the Philippine Data Privacy Act of 2012.",
  updated: legalUpdatedLabel,
  intro:
    "Fides provides booking and business management tools for service businesses. This policy explains what personal information we process, why, and the rights you have under the Data Privacy Act of 2012 (Republic Act No. 10173) and its implementing rules.",
  sections: [
    {
      id: "who-we-are",
      heading: "Who we are",
      paragraphs: [
        `Fides is operated by ${legalEntity.name}, ${legalEntity.address}, as the platform operator. For information about your own account, bookings or visits, Fides acts as a personal information controller. When a business uses Fides to run its bookings, that business decides what it collects from its customers and Fides processes it on the business's behalf as a personal information processor.`,
        `You can reach us about any privacy matter at ${legalEntity.privacyEmail} or through the contact page. Please do not send sensitive personal information through either.`,
      ],
    },
    {
      id: "what-we-collect",
      heading: "Information we collect",
      items: [
        "Account details: name, email address, phone number and password (stored only as a hash by our authentication provider).",
        "Business details: business name, category, address, branches, staff, services, prices and business hours.",
        "Booking details: the service, date, time, staff member, notes and contact details you provide when you book.",
        "Payment and subscription details: plan, billing status and receipts. We do not store full card numbers.",
        "Technical data: device and browser type, IP address and basic usage logs used to keep the service secure and working.",
      ],
    },
    {
      id: "why-we-use-it",
      heading: "Why we use it",
      items: [
        "To create and secure your account and to provide the booking and management features you ask for.",
        "To send booking confirmations, reminders and service messages by email.",
        "To bill subscriptions and prevent fraud and abuse.",
        "To support you, fix problems and improve Fides.",
        "To meet legal and regulatory obligations.",
      ],
      paragraphs: [
        "We process personal information on the basis of your consent, the performance of a contract with you, our legitimate interests in running a secure service, and legal obligations. The purposes are:",
      ],
    },
    {
      id: "sharing",
      heading: "Who we share it with",
      paragraphs: [
        "We do not sell personal information. We share it only as needed to run Fides:",
      ],
      items: [
        "The business you book with, so it can serve you.",
        "Service providers that host our infrastructure, deliver email and process payments, under agreements that require them to protect it.",
        "Authorities, when the law requires it.",
      ],
    },
    {
      id: "retention",
      heading: "How long we keep it",
      paragraphs: [
        "We keep personal information only as long as needed for the purposes above, including any period the law requires for accounting and records. When it is no longer needed we delete or anonymize it.",
        "Database backups are kept for up to 30 days and then deleted. Information we erase leaves our live systems right away and is gone from backups once they expire.",
      ],
    },
    {
      id: "security",
      heading: "How we protect it",
      paragraphs: [
        "We use access controls that separate each business's data, encryption in transit, hashed passwords and logging of sensitive actions. No system is perfectly secure. If a breach affects your personal information in a way that creates a real risk of serious harm, we will notify you and the National Privacy Commission as the law requires.",
      ],
    },
    {
      id: "your-rights",
      heading: "Your rights",
      paragraphs: ["Under the Data Privacy Act you have the right to:"],
      items: [
        "be informed about how your data is processed;",
        "access the personal information we hold about you;",
        "object to processing or withdraw your consent;",
        "correct inaccurate information;",
        "request erasure or blocking where it is no longer needed or was unlawfully processed;",
        "data portability, where it applies;",
        "claim damages for inaccurate, unlawful or unauthorized use of your data;",
        "lodge a complaint with the National Privacy Commission.",
      ],
    },
    {
      id: "cookies",
      heading: "Cookies and similar tools",
      paragraphs: [
        "We use cookies that are needed to sign you in and keep your session secure. We do not use them to build advertising profiles.",
      ],
    },
    {
      id: "children",
      heading: "Children",
      paragraphs: [
        "Fides is not directed to children under 13. A parent or guardian should make bookings on behalf of a child.",
      ],
    },
    {
      id: "changes",
      heading: "Changes to this policy",
      paragraphs: [
        "We will update this page when our practices change and show the date at the top. For significant changes we will also tell account holders by email.",
      ],
    },
    {
      id: "contact",
      heading: "Contact",
      paragraphs: [
        `To exercise your rights or ask a question, email ${legalEntity.privacyEmail} (our privacy contact) or use the contact page and mention that your request is about privacy. We will respond within a reasonable time and may ask you to verify your identity first.`,
      ],
    },
  ],
};
