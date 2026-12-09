// made-up data for the "How booking works" guide. nothing here is read from or written to the database,
// so every customer sees the same friendly example, even before they have a booking or a receipt.

export const SAMPLE_BOOKING = {
  service: "Signature Haircut",
  when: "Fri, Dec 12 · 11:30 AM",
  specialist: "Marco Reyes",
  branch: "Main Branch",
  totalCents: 150000,
} as const;

export const SAMPLE_RECEIPT = {
  number: "RC-1A2B3C4D",
  status: "Paid",
  method: "GCash",
  reference: "GC-045286",
  paidAt: "Dec 12, 2026 · 12:40 PM",
  amountCents: 150000,
} as const;

/** each step points at a real element on a real page (data-tour="..."), and may show an example when the page could be empty */
export const TOUR_STEPS = [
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
] as const;

export type TourStep = (typeof TOUR_STEPS)[number];
export type TourScene = "booking" | "receipt";
