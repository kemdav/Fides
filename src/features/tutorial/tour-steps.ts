import type { TourScene } from "./booking-tour-sample";
import type { TourKey } from "./model";

/** each step points at a real element on a real page (data-tour="..."). `target` may list alternatives, separated by commas, for screens that look different on a phone */
export type TourStep = {
  key: string;
  path: string;
  target: string;
  title: string;
  text: string;
  /** an example for pages that could be empty */
  scene?: TourScene;
};

export type TourDefinition = {
  /** portal tours run inside the customer account, storefront tours on the public pages */
  scope: "portal" | "storefront";
  label: string;
  steps: readonly TourStep[];
};

export const TOURS: Record<TourKey, TourDefinition> = {
  booking: {
    scope: "portal",
    label: "How booking works",
    steps: [
      { key: "book", path: "/customer/dashboard", target: "book-appointment", title: "Start a booking",
        text: "Press Book Appointment whenever you are ready. You will choose your services, a day, an open time and a specialist." },
      { key: "upcoming", path: "/customer/dashboard", target: "upcoming-appointments", title: "Your upcoming visits",
        text: "Bookings you have made show up here as soon as you make them, so you always know what is next." },
      { key: "services", path: "/customer/services", target: "service-catalog", title: "Browse services",
        text: "Compare prices and durations, add what you want, then pick a time that suits you." },
      { key: "bookings", path: "/customer/bookings", target: "booking-list", title: "Manage your bookings",
        text: "Every booking lives here. Reschedule, cancel or leave a review from its row. This is how a booking looks:", scene: "booking" },
      { key: "receipts", path: "/customer/receipts", target: "payment-history", title: "Find your receipts",
        text: "After you pay, the receipt appears in your payment history. Open it to see the details or save it as a PDF. Here is an example:", scene: "receipt" },
    ],
  },
  storefront: {
    scope: "storefront",
    label: "How booking works",
    steps: [
      { key: "menu", path: "/", target: "storefront-nav,storefront-menu", title: "Find your way around",
        text: "Use the menu to move between Home, Services, About and Contact. On a phone it is behind the menu button." },
      { key: "book-now", path: "/", target: "storefront-book-now,storefront-menu", title: "Ready to book?",
        text: "Book now takes you to sign in or create a free account, then straight to your dashboard to book. On a phone it is in the menu." },
      { key: "featured", path: "/", target: "featured-services", title: "See what is on offer",
        text: "These are some of the popular services. Open Services for the full list." },
      { key: "services", path: "/services", target: "service-list", title: "Browse every service",
        text: "Search and compare prices and durations. Choose the ones you want, then continue to booking." },
      { key: "guest", path: "/book", target: "booking-steps", title: "Or book as a guest",
        text: "No account? Book here in four steps: your service, a specialist, a day and time, then review and confirm." },
    ],
  },
};
