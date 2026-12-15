"use client";

import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";
import type { JSX } from "react";
import { loadAppointmentDetailsAction, rescheduleAppointmentAction, updateAppointmentStatusAction } from "@/app/actions/appointments";
import { AppointmentCheckInCode } from "@/components/merchant/appointments/appointment-check-in-code";
import { StatusPill } from "@/components/admin/primitives";
import { StaffConfirmationDialog, StaffSuccessDialog, type StaffSuccessDetails } from "@/components/merchant/staff/staff-confirmation-dialog";
import { DatePicker, SelectField, type SelectOption } from "@/components/ui";
import { WarningDialogIcon } from "@/components/ui/warning-dialog-icon";
import type { BookingRulesDto } from "@/lib/booking/dtos";
import {
  evaluateCustomerSelfServiceWindow,
  generateScheduleTimeSlots,
} from "@/lib/booking/policies";
import { DashboardModal, DashboardModalBody, DashboardModalFooter, DashboardModalHeader } from "@/components/ui/dashboard-modal";
import { useDiscardChanges } from "@/components/ui/discard-changes-dialog";
import { getInitials } from "@/lib/utils";

export type AppointmentDetails = NonNullable<Awaited<ReturnType<typeof loadAppointmentDetailsAction>>>;
const pesos = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", minimumFractionDigits: 0 });

function timeLabel(value: string): string {
  const [h = 0, m = 0] = value.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

function timeOptionsFor(current: string, intervalMinutes = 15): SelectOption[] {
  const generated: SelectOption[] = generateScheduleTimeSlots(
    intervalMinutes,
    0,
    23 * 60 + 59
  ).map((slot) => ({ value: slot.label24, label: slot.label12 }));
  return current && !generated.some((option) => option.value === current)
    ? [...generated, { value: current, label: timeLabel(current) }].sort((a, b) =>
        a.value.localeCompare(b.value)
      )
    : generated;
}

export function AppointmentDetailsModal({ tenantId, appointmentId, rules, onClose, onUpdated, checkInFlow }: {
  tenantId: string;
  appointmentId: string;
  rules?: BookingRulesDto;
  onClose: () => void;
  onUpdated: () => void;
  checkInFlow?: { onBack: () => void; onCheckedIn: () => void };
}): JSX.Element {
  const [details, setDetails] = useState<AppointmentDetails | null>();
  const [mode, setMode] = useState<"details" | "cancel" | "reschedule">("details");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [success, setSuccess] = useState<StaffSuccessDetails | null>(null);

  useEffect(() => {
    let current = true;
    loadAppointmentDetailsAction(tenantId, appointmentId).then(
      (result) => { if (current) setDetails(result); },
      () => { if (current) setDetails(null); },
    );
    return () => { current = false; };
  }, [tenantId, appointmentId, retry]);

  const timezone = details?.timezone ?? "Asia/Manila";
  const dateKey = new Intl.DateTimeFormat("sv-SE", { timeZone: timezone, dateStyle: "short" });
  const timeKey = new Intl.DateTimeFormat("en-GB", { timeZone: timezone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const dateLabel = new Intl.DateTimeFormat("en-PH", { timeZone: timezone, month: "short", day: "numeric" });
  const timeLabel = new Intl.DateTimeFormat("en-PH", { timeZone: timezone, hour: "numeric", minute: "2-digit", hour12: true });
  const start = details ? new Date(details.starts_at) : null;
  const today = dateKey.format(new Date());
  const scheduleChanged = Boolean(start && (date !== dateKey.format(start) || time !== timeKey.format(start)));
  const canSaveSchedule = date >= today && Boolean(time) && scheduleChanged;
  const canReschedule = details?.status === "confirmed" || details?.status === "pending_approval";
  const canCancel = canReschedule || details?.status === "checked_in";
  const status = details?.status;
  const statusText = status ? status[0].toUpperCase() + status.slice(1).replaceAll("_", " ") : "";
  const slotIntervalMinutes = rules?.slotIntervalMinutes ?? 15;
  const selfServiceCancelWindow =
    details && mode === "cancel" && rules
      ? evaluateCustomerSelfServiceWindow({
          action: "cancel",
          appointmentStartsAt: details.starts_at,
          cancellationWindowHours: rules.cancellationWindowHours,
          rescheduleWindowHours: rules.rescheduleWindowHours,
        })
      : null;
  const selfServiceRescheduleWindow =
    details && mode === "reschedule" && rules
      ? evaluateCustomerSelfServiceWindow({
          action: "reschedule",
          appointmentStartsAt: details.starts_at,
          cancellationWindowHours: rules.cancellationWindowHours,
          rescheduleWindowHours: rules.rescheduleWindowHours,
        })
      : null;
  const statusTone = status === "confirmed" ? "success" : status === "pending_approval" ? "warning"
    : status === "checked_in" || status === "in_service" ? "info" : status === "cancelled" ? "danger" : "neutral";

  async function submit(nextStatus?: "Check In" | "Confirmed" | "Completed" | "Cancelled") {
    if (busy || !details) return;
    setBusy(true);
    setError("");
    try {
      const result = nextStatus
        ? await updateAppointmentStatusAction({ appointmentId, tenantIdParam: tenantId, newStatus: nextStatus, expectedStatus: details.status })
        : await rescheduleAppointmentAction({ appointmentId, tenantId, date, time, expectedStart: details.starts_at });
      if (!result.success) {
        setError(result.error);
        return;
      }
      if (nextStatus === "Check In" && checkInFlow) {
        onUpdated();
        checkInFlow.onCheckedIn();
        return;
      }
      const confirmation = {
        "Check In": { title: "Customer Checked In", description: `${details.customerName} is checked in for this appointment.` },
        Confirmed: { title: "Appointment Confirmed", description: `${details.customerName}’s appointment is confirmed.` },
        Completed: { title: "Appointment Completed", description: `${details.customerName}’s appointment was marked as completed.` },
        Cancelled: { title: "Appointment Cancelled", description: `${details.customerName}’s appointment was cancelled.` },
      };
      setSuccess(nextStatus ? confirmation[nextStatus] : {
        title: "Appointment Rescheduled",
        description: `The new date and time were saved for ${details.customerName}’s appointment.`,
      });
      onUpdated();
    } catch {
      setError("The appointment could not be updated. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const fields: [string, string][] = details && start ? [
    [
      "Service",
      details.appointment_services
        .map((line) => line.item_name ?? line.services?.name ?? line.packages?.name ?? line.service_addons?.name)
        .filter(Boolean)
        .join(", ") || "Not assigned",
    ],
    ["Schedule", `${dateLabel.format(start)} · ${timeLabel.format(start)}`],
    ["Staff", details.staff_members?.full_name || "Unassigned"],
    ["Duration", `${Math.round((Date.parse(details.ends_at) - start.getTime()) / 60_000)} minutes`],
    ["Resource / chair", details.resource_allocations.map(({ resources }) => resources?.name).filter(Boolean).join(", ") || "Not assigned"],
    ["Amount due", pesos.format(details.amountDue / 100)],
  ] : [];

  function changeMode(next: typeof mode) {
    setMode(next);
    setError("");
    if (next === "reschedule" && start) {
      setDate(dateKey.format(start));
      setTime(timeKey.format(start));
    }
  }

  const dirtySchedule = mode === "reschedule" && scheduleChanged;
  const closeGuard = useDiscardChanges(dirtySchedule, onClose, busy);
  const backGuard = useDiscardChanges(dirtySchedule, () => changeMode("details"), busy);

  if (success) return <StaffSuccessDialog {...success} onClose={onClose} />;
  if (checkInFlow && mode === "details" && error) {
    return (
      <StaffConfirmationDialog title="Couldn’t Check In" tone="warning" description={error} onClose={() => setError("")}>
        <Button variant="brand" size="xs" onClick={() => setError("")}>Got it</Button>
      </StaffConfirmationDialog>
    );
  }

  return (
    <>
      <DashboardModal open onClose={closeGuard.requestClose} labelledBy="appointment-details-title" busy={busy}
        onSubmit={(event) => { event.preventDefault(); if (mode === "reschedule" && canSaveSchedule) void submit(); }}>
        <DashboardModalHeader titleId="appointment-details-title" onClose={closeGuard.requestClose} closeLabel="Close appointment details" busy={busy}
          title={mode === "reschedule" ? "Reschedule Appointment" : mode === "cancel" ? "Cancel Appointment" : "Appointment Details"}
          badge={details && <StatusPill tone={statusTone}>{statusText}</StatusPill>}
          description={mode === "reschedule" ? "Choose a new date or time for this appointment."
            : details && `${details.id.slice(0, 8).toUpperCase()} · ${details.source === "walk_in" ? "Walk-in booking" : details.source === "phone" ? "Phone booking" : "Online booking"}`}
        />

        <DashboardModalBody>
          {details === undefined && <p role="status" className="text-sm text-muted">Loading appointment…</p>}
          {details === null && (
            <div className="rounded-lg bg-mist p-4">
              <p role="alert" className="text-sm text-danger-dark">This appointment could not be loaded.</p>
              <Button variant="secondary" size="xs" className="mt-3" onClick={() => { setDetails(undefined); setRetry(retry + 1); }}>Try again</Button>
            </div>
          )}
          {details && (
            <>
              <div className="flex items-start gap-3">
                <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-burnt/10 text-sm font-semibold text-burnt-dark">
                  {getInitials(details.customerName)}
                </span>
                <div className="min-w-0">
                  <h3 className="break-words text-base font-semibold">{details.customerName}</h3>
                  {mode !== "reschedule" && (details.customers?.phone || details.customers?.email) && (
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted">
                      {details.customers.phone && <a className="break-all underline-offset-2 hover:underline" href={`tel:${details.customers.phone}`}>{details.customers.phone}</a>}
                      {details.customers.email && <a className="break-all underline-offset-2 hover:underline" href={`mailto:${details.customers.email}`}>{details.customers.email}</a>}
                    </div>
                  )}
                </div>
              </div>
              {mode !== "reschedule" && <dl className="grid grid-cols-2 gap-x-3 gap-y-4 rounded-xl bg-mist p-4 sm:grid-cols-3 sm:gap-x-5">
                {fields.map(([label, value]) => (
                  <div key={label} className="min-w-0">
                    <dt className="text-xs text-muted">{label}</dt>
                    <dd className="mt-1 break-words text-sm font-semibold">{value}</dd>
                  </div>
                ))}
              </dl>}
              {status === "confirmed" && mode === "details" && !checkInFlow && (
                <AppointmentCheckInCode code={details.id} />
              )}
              {mode === "cancel" && (
                <div className="space-y-2">
                  <p className="flex items-center gap-2 rounded-lg bg-danger-bg p-3 text-sm text-danger-dark">
                    <WarningDialogIcon className="size-5" />
                    <span>Cancel this appointment for {details.customerName}?</span>
                  </p>
                  {selfServiceCancelWindow && !selfServiceCancelWindow.allowed && (
                    <p className="rounded-lg bg-warn-bg px-3 py-2 text-xs text-warn-fg">
                      Within the customer {selfServiceCancelWindow.cutoffHours}h cancellation cutoff — operator override applies.
                    </p>
                  )}
                </div>
              )}
              {mode === "reschedule" && start && (
                <div className="space-y-4">
                  <dl className="rounded-lg bg-mist px-4 py-3">
                    <dt className="text-xs text-muted">Current schedule</dt>
                    <dd className="mt-1 text-sm font-semibold">{dateLabel.format(start)} at {timeLabel.format(start)}</dd>
                  </dl>
                  {selfServiceRescheduleWindow && !selfServiceRescheduleWindow.allowed && (
                    <p className="rounded-lg bg-warn-bg px-3 py-2 text-xs text-warn-fg">
                      Within the customer {selfServiceRescheduleWindow.cutoffHours}h rescheduling cutoff — operator override applies.
                    </p>
                  )}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="flex flex-col gap-2">
                      <label htmlFor="reschedule-date" className="text-sm font-semibold text-ink">New date</label>
                      <DatePicker id="reschedule-date" value={date >= today ? date : ""} min={today} onChange={setDate} disabled={busy} ariaLabel="Choose new date" />
                    </div>
                    <div className="flex flex-col gap-2">
                      <label htmlFor="reschedule-time" className="text-sm font-semibold text-ink">New time</label>
                      <SelectField id="reschedule-time" value={time} options={timeOptionsFor(time, slotIntervalMinutes)} onChange={setTime} disabled={busy} placeholder="Select a time" floating />
                    </div>
                  </div>
                  <p className="text-xs text-muted">Times are shown in {timezone}.</p>
                </div>
              )}
              {error && <p role="alert" className="rounded-lg bg-danger-bg p-3 text-sm text-danger-dark">{error}</p>}
            </>
          )}
        </DashboardModalBody>

        <DashboardModalFooter>
          <>
            {checkInFlow && mode === "details" && (
              <Button variant="secondary" size="xs" disabled={busy} onClick={checkInFlow.onBack}>Back</Button>
            )}
            {details && mode === "details" && (
              <>
                {canCancel && <Button variant="danger" size="xs" className="order-last w-full sm:order-none sm:mr-auto sm:w-auto" disabled={busy} onClick={() => changeMode("cancel")}>Cancel appointment</Button>}
                {canReschedule && <Button variant="secondary" size="xs" disabled={busy} onClick={() => changeMode("reschedule")}>Reschedule</Button>}
                {status === "confirmed" && (
                  <Button variant="brand" size="xs" disabled={busy} onClick={() => void submit("Check In")}>
                    {checkInFlow ? "Confirm check in" : "Check in"}
                  </Button>
                )}
                {(status === "checked_in" || status === "in_service") && !checkInFlow && (
                  <Button variant="brand" size="xs" disabled={busy} onClick={() => void submit("Completed")}>
                    Mark completed
                  </Button>
                )}
                {status === "pending_approval" && <Button variant="brand" size="xs" disabled={busy} onClick={() => void submit("Confirmed")}>Confirm</Button>}
              </>
            )}
            {mode !== "details" && <Button variant="secondary" size="xs" disabled={busy} onClick={backGuard.requestClose}>Back</Button>}
            {mode === "cancel" && <Button variant="danger" size="xs" disabled={busy} onClick={() => void submit("Cancelled")}>Confirm cancellation</Button>}
            {mode === "reschedule" && <Button variant="brand" size="dialog" type="submit" disabled={busy || !canSaveSchedule}>{busy ? "Saving…" : "Save schedule"}</Button>}
          </>
        </DashboardModalFooter>
      </DashboardModal>
      {closeGuard.confirmation}
      {backGuard.confirmation}
    </>
  );
}
