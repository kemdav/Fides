"use client";

import { useMemo } from "react";
import type { JSX, ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { TutorialProvider, useTutorial } from "./tutorial-provider";
import type { TutorialStep } from "./types";

const storefrontPaths = ["", "/services", "/book", "/about", "/contact"] as const;

export function StorefrontTutorial({ workspace, children }: { workspace: string; children: ReactNode }): JSX.Element {
  const pathname = usePathname();
  const base = `/${encodeURIComponent(workspace)}` as const;
  const enabled = storefrontPaths.some((path) => pathname === `${base}${path}` || pathname === (path || "/"));
  const steps = useMemo<readonly TutorialStep[]>(() => [
    {
      id: "browse-services", section: "Services", href: `${base}/services`, targets: ["storefront-services"],
      title: "Browse Services",
      description: "Search the service menu or browse by category.",
    },
    {
      id: "select-service", section: "Services", href: `${base}/services`, targets: ["storefront-service-cards", "storefront-services"],
      title: "Select a Service",
      description: "Compare each service's price and duration, then select one to start a booking.",
      interactive: true,
      advanceOn: "select-service",
    },
    {
      id: "choose-addons", section: "Booking", href: `${base}/book`, targets: ["storefront-selection-panel", "storefront-branches"],
      title: "Choose Add-Ons",
      description: "Choose a branch if prompted, then review your service and add any optional extras. Use the booking form’s Continue button to choose a specialist.",
      interactive: true,
      advanceOn: "booking-specialist",
    },
    {
      id: "choose-specialist", section: "Booking", href: `${base}/book`, targets: ["storefront-specialist-panel", "storefront-specialist-step", "storefront-branches"],
      title: "Choose a Specialist",
      description: "Select a team member or choose any available specialist. Use the booking form’s Continue button to see available times.",
      interactive: true,
      advanceOn: "booking-schedule",
    },
    {
      id: "choose-schedule", section: "Booking", href: `${base}/book`, targets: ["storefront-schedule-panel", "storefront-schedule-step", "storefront-branches"],
      title: "Choose a Date & Time",
      description: "Check availability and select a date and time that works for you.",
    },
    {
      id: "review-booking", section: "Booking", href: `${base}/book`, targets: ["storefront-review-panel", "storefront-review-step", "storefront-branches"],
      title: "Review Your Booking",
      description: "Check your selections before continuing. Once your appointment is confirmed, open its QR check-in pass in My Bookings.",
    },
  ], [base]);

  return (
    <TutorialProvider key={workspace} surface="customer_storefront" workspace={workspace}
      steps={steps}
      welcome={{
        title: "Quick Booking Guide",
        description: "Take a short interactive walkthrough to see how to choose a service, personalize your visit, and review your booking.",
      }}
      completionDescription="To revisit this guide, select How booking works on the storefront."
      enabled={enabled} autoStart={false} modal={false}>
      {children}
    </TutorialProvider>
  );
}

export function StorefrontBookingGuideButton({ className }: { className?: string }): JSX.Element | null {
  const tutorial = useTutorial("customer_storefront");
  if (!tutorial) return null;

  return (
    <Button variant="ghost" size="sm" className={cn("whitespace-nowrap text-burnt", className)}
      aria-haspopup="dialog" data-tutorial-replay onClick={(event) => tutorial.replay(event.currentTarget)}>
      How booking works
    </Button>
  );
}
