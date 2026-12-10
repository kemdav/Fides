"use client";

import type { JSX } from "react";
import { Button } from "@/components/ui/button";
import { useCustomerDashboard } from "./customer-dashboard-shell";

export function CustomerBookAppointmentButton(): JSX.Element {
  const { openDialog } = useCustomerDashboard();

  return (
    <Button variant="brand" aria-haspopup="dialog"
      onClick={() => openDialog({ kind: "book" })} className="shrink-0"
      data-tutorial-target="customer-dashboard-book-appointment">
      <span aria-hidden="true" className="text-lg leading-none">+</span>
      Book Appointment
    </Button>
  );
}
