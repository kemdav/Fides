import type { LegalDocument } from "./types.ts";
import { legalEntity } from "./entity.ts";
import { legalUpdatedLabel } from "./types.ts";

export const termsOfService: LegalDocument = {
  title: "Terms of Service",
  description: "The terms that apply when you use Fides as a business, staff member or customer.",
  updated: legalUpdatedLabel,
  intro:
    `These terms are between you and ${legalEntity.name}, ${legalEntity.address}, which operates Fides. They govern your use of Fides, including our website, dashboards and booking pages. By creating an account or using Fides you agree to them. If you do not agree, please do not use the service.`,
  sections: [
    {
      id: "the-service",
      heading: "The service",
      paragraphs: [
        "Fides gives service businesses a booking website and a management dashboard, and gives their customers a way to book. Features depend on the plan a business subscribes to. We may improve, change or retire features, and will give reasonable notice of changes that materially reduce what a paid plan includes.",
      ],
    },
    {
      id: "accounts",
      heading: "Accounts",
      items: [
        "You must give accurate information and keep it up to date.",
        "You are responsible for activity under your account and for keeping your password secret.",
        "A business owner is responsible for the staff they invite and the access they grant.",
        "Tell us promptly if you think your account has been accessed without permission.",
      ],
    },
    {
      id: "business-responsibilities",
      heading: "Business responsibilities",
      paragraphs: [
        "A business using Fides is responsible for the services, prices, availability and policies it publishes, for honoring the bookings it accepts, and for complying with the laws that apply to it. A business that collects customers' personal information through Fides must handle it lawfully, including under the Data Privacy Act of 2012.",
      ],
    },
    {
      id: "customers",
      heading: "Customers",
      paragraphs: [
        "Bookings are agreements between you and the business. Fides provides the tool but is not a party to the service itself. Cancellation and rescheduling rules are set by each business and shown when you book.",
      ],
    },
    {
      id: "subscriptions",
      heading: "Plans, billing and renewals",
      items: [
        "Paid plans are billed in Philippine pesos for the period shown at checkout.",
        "Plans renew until cancelled. Changes and cancellations take effect at the end of the current period unless stated otherwise.",
        "If a payment fails or a plan lapses, we may limit features or suspend the account after reasonable notice.",
        "Fees already paid are non-refundable except where the law requires otherwise.",
      ],
    },
    {
      id: "acceptable-use",
      heading: "Acceptable use",
      paragraphs: ["You agree not to:"],
      items: [
        "break the law or infringe anyone's rights;",
        "upload harmful, deceptive or abusive content;",
        "try to access another business's data or probe, disrupt or overload the service;",
        "scrape, resell or reverse engineer Fides except as the law allows;",
        "use the service to send spam.",
      ],
    },
    {
      id: "your-content",
      heading: "Your content",
      paragraphs: [
        "You keep ownership of the content and data you put into Fides. You give us a limited licence to host, process and display it only to operate and improve the service for you. Fides and its branding remain our property.",
      ],
    },
    {
      id: "privacy",
      heading: "Privacy",
      paragraphs: ["How we handle personal information is described in our Privacy Policy, which forms part of these terms."],
    },
    {
      id: "availability",
      heading: "Availability and support",
      paragraphs: [
        "We work to keep Fides available but do not promise uninterrupted service. Planned maintenance and events outside our control may cause downtime.",
      ],
    },
    {
      id: "termination",
      heading: "Suspension and termination",
      paragraphs: [
        "You may stop using Fides and cancel your plan at any time. We may suspend or end access for breach of these terms, unpaid fees or legal reasons. On termination you can ask for an export of your data within a reasonable period before it is deleted.",
      ],
    },
    {
      id: "liability",
      heading: "Disclaimers and liability",
      paragraphs: [
        "Fides is provided as available. To the extent the law allows, we are not liable for indirect or consequential losses, or for losses from a business's own conduct, and our total liability for any claim is limited to the fees you paid for the service in the 12 months before the claim. Nothing here limits liability that cannot be limited by law.",
      ],
    },
    {
      id: "governing-law",
      heading: "Governing law",
      paragraphs: [
        "These terms are governed by the laws of the Republic of the Philippines. Disputes will be brought in the proper courts of the Philippines, after the parties try in good faith to resolve them.",
      ],
    },
    {
      id: "changes",
      heading: "Changes to these terms",
      paragraphs: [
        "We may update these terms. We will show the date at the top and tell account holders about significant changes. Continuing to use Fides after a change means you accept it.",
      ],
    },
    {
      id: "contact",
      heading: "Contact",
      paragraphs: [`Questions about these terms can be sent to ${legalEntity.privacyEmail} or through the contact page.`],
    },
  ],
};
