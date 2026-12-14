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
      { key: "bookings", path: "/customer/appointments", target: "booking-list", title: "Manage your bookings",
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

/** "Brand your website": the Branding & Landing Page tab of Website Settings, shown the first time an owner opens it. every target is on that tab */
export const BRANDING_TOUR = {
  label: "Brand your website",
  steps: [
    { key: "logo", target: "brand-logo", title: "Add your logo",
      text: "Upload a PNG, JPG, SVG or WebP up to 2 MB. No logo yet? Your initials show in its place. Once a logo is uploaded, we suggest colour palettes from it." },
    { key: "name", target: "brand-name", title: "Your business name",
      text: "This is the name customers see at the top of your website and on their bookings. Use the name people already know you by." },
    { key: "typography", target: "brand-typography", title: "Pick your fonts",
      text: "Each pairing sets one font for headings and one for body text. Choose the one that feels like your space." },
    { key: "colors", target: "brand-colors", title: "Choose your colours",
      text: "Primary fills the background, Secondary the sections and cards, and Accent the buttons and links. Text on your colours switches between dark and light so it stays readable." },
    { key: "preview", target: "brand-preview", title: "Watch it come together",
      text: "Every change shows here straight away, before anything goes live. Preview website opens it full size." },
    { key: "save", target: "website-save", title: "Save or publish",
      text: "Save draft keeps your changes without showing them to customers. Publish changes puts them on your live website." },
  ],
} as const satisfies { label: string; steps: readonly Pick<TourStep, "key" | "target" | "title" | "text">[] };
