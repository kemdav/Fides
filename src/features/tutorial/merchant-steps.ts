import { canManageBookings } from "@/lib/merchant/workspace-roles";
import type { WorkspaceRole } from "@/lib/merchant/workspace-roles";
import type { TutorialStep } from "./types";

export function merchantTutorialSteps(workspace: string, role: WorkspaceRole): TutorialStep[] {
  const dashboard = `/${encodeURIComponent(workspace)}/dashboard` as const;
  const canManage = canManageBookings(role);
  const managesTeam = role === "owner" || role === "admin";
  const steps: TutorialStep[] = [
    {
      id: "overview-metrics", section: "Overview", href: dashboard, targets: ["overview-metrics"],
      title: "Overview KPIs",
      description: role === "staff"
        ? "See your bookings, customers, and completed visits. Your commission appears here when your workspace plan includes it."
        : managesTeam
          ? "Track revenue, total bookings, active customers, and average order value at a glance."
          : "See today's appointments, total bookings, checked-in customers, and completed visits.",
    },
    {
      id: "overview-schedule", section: "Overview", href: dashboard, targets: ["overview-schedule"],
      title: "Daily Schedule",
      description: "Today's bookings appear beside the calendar. Select a date to see its activity, or use Next to continue.",
      interactive: true,
      advanceOn: "overview-date",
    },
  ];

  if (canManage) steps.push({
    id: "overview-actions", section: "Overview", href: dashboard, targets: ["overview-quick-actions"],
    title: "Quick Actions",
    description: "Start QR check-in, create a booking, or add a walk-in from the dashboard header.",
  });

  steps.push(
    {
      id: "appointments-kpis", section: "Appointments", href: `${dashboard}/appointments`, targets: ["appointments-kpis"],
      title: "Appointments at a Glance",
      description: "Review today's appointments, pending approvals, check-ins, and completed visits.",
    },
    {
      id: "appointments-table", section: "Appointments", href: `${dashboard}/appointments`, targets: ["appointments-list"],
      title: "Appointments Toolbar & Table",
      description: "Search appointments, filter by date or status, and review each booking's row actions.",
    },
  );

  if (canManage) steps.push(
    {
      id: "walk-in-add-action", section: "Walk-Ins", href: `${dashboard}/walk-ins`, targets: ["add-walk-in"],
      title: "Add a Walk-In",
      description: "Use + Add walk-in when a customer arrives without an appointment.",
    },
    {
      id: "walk-ins", section: "Walk-Ins", href: `${dashboard}/walk-ins`, targets: ["waiting-list"],
      title: "Waiting List",
      description: "Review the queue and assign an opening when one becomes available.",
    },
    {
      id: "service-creation", section: "Services", href: `${dashboard}/services`, targets: ["service-create-actions"],
      title: "Create Services & Packages",
      description: "Open a form to add a service, create an add-on, or bundle services into a package. You can also use Next to continue without opening a form.",
      interactive: true,
      advanceOn: "catalog-create",
    },
    {
      id: "service-catalog", section: "Services", href: `${dashboard}/services`, targets: ["services-catalog"],
      title: "Service Catalog",
      description: "Search and filter the catalog, manage categories, and review service details and row actions.",
    },
  );

  if (managesTeam) steps.push({
    id: "staff-management", section: "Staff & Availability", href: `${dashboard}/staff`, targets: ["staff-roster"],
    title: "Staff & Permissions",
    description: "Manage team access, permissions, invitations, and staff assignments.",
  });

  if (canManage) {
    steps.push({
      id: "availability", section: "Staff & Availability", href: `${dashboard}/availability`, targets: ["availability-controls"],
      title: "Studio Availability & Working Hours",
      description: "Review recurring shifts and working hours in the studio's time zone. Use the week controls to check another week.",
    });
  }

  if (managesTeam) {
    steps.push(
      {
        id: "payments", section: "Payments & Reports", href: `${dashboard}/payments`, targets: ["payments-ledger"],
        title: "Payments & Transactions",
        description: "Review payment totals, outstanding balances, and transaction history.",
      },
      {
        id: "reports", section: "Payments & Reports", href: `${dashboard}/reports`, targets: ["business-reports"],
        title: "Business Reports",
        description: "Review business performance and operational summaries, then adjust the report filters as needed.",
      },
      {
        id: "website-settings", section: "Configuration", href: `${dashboard}/settings/website`, targets: ["website-controls"],
        title: "Website Settings",
        description: role === "owner"
          ? "Review your storefront's visibility and publish changes when you're ready."
          : "Review the storefront's visibility. The workspace owner manages publishing, booking settings, and billing.",
      },
    );
  } else if (canManage) {
    steps.push({
      id: "payments", section: "Payments", href: `${dashboard}/payments`, targets: ["payments-ledger"],
      title: "Payments & Transactions",
      description: "Review payment totals, outstanding balances, and transaction history.",
    });
  }

  if (role === "owner") {
    steps.push(
      {
        id: "booking-settings", section: "Configuration", href: `${dashboard}/settings/booking`, targets: ["booking-rules"],
        title: "Booking Settings",
        description: "Review the rules that shape customer booking, cancellation, and rescheduling.",
      },
      {
        id: "subscription-settings", section: "Configuration", href: `${dashboard}/settings/subscription`, targets: ["subscription-plan"],
        title: "Subscription",
        description: "Review your current plan, usage, invoices, and billing controls.",
      },
    );
  }

  return steps;
}
