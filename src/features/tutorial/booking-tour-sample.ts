// made-up data for the "How booking works" guide. nothing here is read from or written to the database,
// so every customer sees the same friendly example whatever the business sells.

export const SAMPLE_SERVICES = [
  { name: "Signature Haircut", minutes: 45, priceCents: 150000, selected: true },
  { name: "Botanical Spa Manicure", minutes: 60, priceCents: 95000, selected: false },
  { name: "Deep Tissue Massage", minutes: 90, priceCents: 220000, selected: false },
] as const;

export const SAMPLE_DAYS = [
  { weekday: "Thu", day: "11", selected: false },
  { weekday: "Fri", day: "12", selected: true },
  { weekday: "Sat", day: "13", selected: false },
  { weekday: "Mon", day: "15", selected: false },
] as const;

export const SAMPLE_TIMES = [
  { label: "10:00 AM", selected: false },
  { label: "11:30 AM", selected: true },
  { label: "2:00 PM", selected: false },
  { label: "4:30 PM", selected: false },
] as const;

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

export const TOUR_STEPS = [
  { key: "browse", title: "Browse services", text: "Pick a service and check its price and how long it takes before you book." },
  { key: "time", title: "Choose a time", text: "Choose your day and an open time. You can also pick a specialist and a branch." },
  { key: "confirm", title: "Confirm your booking", text: "Review the details and confirm. You can book as a guest, or sign in to manage it later." },
  { key: "receipt", title: "Find your receipt", text: "After you pay, your receipt appears under Receipts in your account. Open it to see the details or save it as a PDF." },
] as const;

export type TourStepKey = (typeof TOUR_STEPS)[number]["key"];
