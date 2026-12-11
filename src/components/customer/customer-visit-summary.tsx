import type { JSX, ReactNode } from "react";
import { useInbox } from "@/components/notifications/inbox-provider";
import { MetricCard } from "@/components/admin/metric-card";
import type { CustomerDashboardMetrics } from "@/features/customer-dashboard";
import { CustomerResponsiveDateTimeText } from "./customer-responsive-date-time";

type VisitSummaryProps =
  | { status: "loading" }
  | { status: "unavailable"; message: ReactNode }
  | { status: "ready"; metrics: CustomerDashboardMetrics };

const countFormat = new Intl.NumberFormat("en-PH");

export function CustomerVisitSummary(props: VisitSummaryProps): JSX.Element {
  const { state, unread } = useInbox();
  const metrics = props.status === "ready" ? props.metrics : null;
  const next = metrics?.nextAppointment;
  const nextLabel = next
    ? <time dateTime={next.startsAt}><CustomerResponsiveDateTimeText value={next.startsAt} includeTime includeWeekday /></time>
    : "None scheduled";
  const fallbackCaption = props.status === "loading" ? "Loading…" : "Unavailable";

  return (
    <section aria-label="Your visit summary" aria-busy={props.status === "loading"}
      className="grid min-w-0 grid-cols-2 gap-5 md:grid-cols-3">
      <div className="col-span-2 grid min-w-0 md:col-span-1" data-tutorial-target="customer-dashboard-next-appointment">
        <MetricCard compact featured stackOnMobile label="Next Appointment" icon="calendar"
          value={metrics ? nextLabel : "—"}
          caption={metrics
            ? next ? next.serviceNames.join(", ") || "Upcoming appointment" : "Book an appointment to plan your next visit."
            : fallbackCaption} />
      </div>
      <MetricCard compact stackOnMobile largeValue label="Completed Visits" icon="check-circle"
        value={metrics ? countFormat.format(metrics.completedVisits) : "—"}
        valueSuffix={metrics ? metrics.completedVisits === 1 ? " visit" : " visits" : undefined}
        caption={metrics ? "Total visits with this business" : fallbackCaption} />
      <div aria-live="polite" aria-atomic="true" className="grid min-w-0">
        <MetricCard compact stackOnMobile largeValue label="Unread Updates" icon="bell"
          value={state.status === "ready" ? countFormat.format(unread) : "—"}
          caption={state.status === "ready"
            ? unread ? "In your notifications" : "You’re all caught up"
            : state.status === "loading" ? "Loading…" : "Unavailable"} />
      </div>
      {props.status === "unavailable" && <p role="status" className="col-span-full text-sm text-muted">{props.message}</p>}
    </section>
  );
}
