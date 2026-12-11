"use client";

import type { JSX } from "react";
import { Button } from "@/components/ui/button";
import { useCustomerDashboard } from "./customer-dashboard-shell";

export function CustomerBookAppointmentButton(): JSX.Element {
  const { openDialog } = useCustomerDashboard();

  return (
    <Button variant="brand" aria-haspopup="dialog" data-tour="book-appointment"
      data-tutorial-target="customer-dashboard-book-appointment"
      onClick={() => openDialog({ kind: "book" })} className="shrink-0">
      <span aria-hidden="true" className="text-lg leading-none">+</span>
      Book Appointment
    </Button>
  );
}
