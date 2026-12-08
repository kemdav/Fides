import type { Metadata } from "next";
import { CustomerAppointmentsView } from "@/components/customer/appointments/customer-appointments-view";

export const metadata: Metadata = {
  title: "My Bookings",
  robots: { index: false, follow: false },
};

export default CustomerAppointmentsView;
