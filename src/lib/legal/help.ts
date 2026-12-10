import type { LegalSection } from "./types.ts";

export const helpSections: readonly LegalSection[] = [
  {
    id: "getting-started",
    heading: "Getting started",
    faqs: [
      {
        question: "What is Fides?",
        answer:
          "Fides gives service businesses an official booking website and a dashboard to manage appointments, customers, staff and daily operations in one place.",
      },
      {
        question: "How do I set up my business?",
        answer:
          "Choose Create an account, enter your business details and pick a plan. Once your application is reviewed you can add services, staff and business hours from the dashboard.",
      },
      {
        question: "How long does approval take?",
        answer:
          "We review every new business application. You will receive an email as soon as a decision is made, and you can sign in to check the status at any time.",
      },
    ],
  },
  {
    id: "bookings",
    heading: "Bookings and customers",
    faqs: [
      {
        question: "How do customers book?",
        answer:
          "Each business gets its own booking page. Customers choose a service, a time and a staff member, then confirm. They get an email confirmation.",
      },
      {
        question: "Can I cancel or reschedule a booking?",
        answer:
          "Yes. Use the link in your confirmation email or your customer account. Each business sets its own cancellation rules, which are shown when you book.",
      },
      {
        question: "I did not receive my confirmation email.",
        answer:
          "Check your spam folder and make sure the address is correct. If it still does not arrive, contact the business or send us a message.",
      },
    ],
  },
  {
    id: "account",
    heading: "Account and sign in",
    faqs: [
      {
        question: "I forgot my password.",
        answer:
          "On the sign in page choose the forgot password link and we will email you a reset link. The link expires after a short time, so use it soon after it arrives.",
      },
      {
        question: "How do staff members sign in?",
        answer:
          "Business owners invite staff by email. Staff accept the invitation, set a password and then sign in from the staff sign in link on the login page.",
      },
    ],
  },
  {
    id: "plans",
    heading: "Plans and billing",
    faqs: [
      {
        question: "Which plans are available?",
        answer: "The current plans and what each includes are listed on the pricing section of the home page.",
      },
      {
        question: "How do I change or cancel my plan?",
        answer:
          "Open the billing page in your dashboard to change plans or cancel renewal. Changes take effect at the end of the current period.",
      },
    ],
  },
  {
    id: "privacy",
    heading: "Privacy and data",
    faqs: [
      {
        question: "How is my personal information used?",
        answer: "Only to provide the service you asked for. Read the Privacy Policy for the full details and your rights.",
      },
      {
        question: "How do I ask for my data to be corrected or deleted?",
        answer:
          "Send a request through the contact page and mention that it is about privacy. We will verify your identity and respond within a reasonable time.",
      },
    ],
  },
];
