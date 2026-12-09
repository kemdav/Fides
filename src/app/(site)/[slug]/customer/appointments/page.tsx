import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "My Bookings",
  robots: { index: false, follow: false },
};

export { CustomerAppointmentsView as default } from "@/components/customer/appointments/customer-appointments-view";
