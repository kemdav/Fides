import type { TutorialStep } from "./types";

export function customerDashboardTutorialSteps(slug: string): TutorialStep[] {
  const customerPath = (path: string): `/${string}` =>
    `/${encodeURIComponent(slug)}/customer/${path}`;

  return [
    {
      id: "book-appointment",
      section: "Dashboard",
      href: customerPath("dashboard"),
      targets: ["customer-dashboard-book-appointment"],
      title: "Book an Appointment",
      description: "Start a new booking here and choose the service, specialist, and time that work for you.",
    },
    {
      id: "next-appointment",
      section: "Dashboard",
      href: customerPath("dashboard"),
      targets: ["customer-dashboard-next-appointment"],
      title: "Your Next Appointment",
      description: "Your next scheduled visit appears here, with its date, time, and service.",
    },
    {
      id: "receipts",
      section: "Receipts",
      href: customerPath("receipts"),
      targets: ["customer-dashboard-receipts"],
      title: "Receipts",
      description: "Search your payment history, check receipt details, and download a PDF.",
    },
    {
      id: "my-account",
      section: "My Account",
      href: customerPath("account"),
      targets: ["customer-dashboard-account"],
      title: "My Account",
      description: "Update your profile and manage your sign-in details from this page.",
    },
  ];
}
