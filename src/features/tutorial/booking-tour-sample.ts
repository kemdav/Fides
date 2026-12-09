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

export type TourScene = "booking" | "receipt";
