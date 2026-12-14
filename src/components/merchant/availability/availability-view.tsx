"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { updateAvailabilityAction } from "@/app/actions/availability";
import type { ApprovedLeave, AvailabilityManagementView, AvailabilityMetrics, BusinessClosure, ManagementMutation, ScheduleView, SharedResource } from "@/features/availability";
import { Icon } from "@/components/admin/icon";
import { MetricCard } from "@/components/admin/metric-card";
import {
  PageContent,
  PageHeading,
  Surface,
} from "@/components/admin/primitives";
import { MerchantSidebar } from "@/components/merchant/merchant-sidebar";
import { SuccessFeedbackModal } from "@/components/merchant/services/confirmation-modals";
import { Button, buttonClasses } from "@/components/ui/button";
import { MascotLoadingDialog } from "@/components/ui/mascot-loading-dialog";
import { SelectField } from "@/components/ui/select-field";
import { MANILA_TIMEZONE } from "@/lib/date-utils";
import type { ManilaWeekDay } from "@/lib/date-utils";
import type { ActionResult } from "@/lib/result";
import type { WorkspaceRole } from "@/lib/merchant/workspace-roles";
import {
  getWeek,
  moveWeek,
  toCalendarStaff,
  toClosingWeekdays,
  weekLabel,
} from "./availability-calendar";
import {
  defaultWeek,
  allTargets,
  lunch,
} from "./availability-data";
import type { TimeBlock } from "./availability-data";
import {
  AvailabilityManagement,
  AvailabilityRecordDetails,
  ClosureList,
  ResourceList,
} from "./availability-management";
import { AvailabilitySavingContext, surfaceClass } from "./availability-ui";
import { ResourceEditor } from "./resource-editor";
import { ScheduleTable } from "./schedule-table";
import { StaffShiftEditor, StaffTimeOffEditor } from "./staff-availability-editor";
import { ClosureEditor } from "./closure-editor";
import { WeeklyCalendar } from "./weekly-calendar";
import { MetricGrid } from "@/components/ui/metric-grid";

type Mode = "table" | "calendar";
type ReturnTo = "resources" | "closures";
type Dialog =
  | { type: ReturnTo }
  | { type: "dated-shift" | "staff-leave"; member: ScheduleView["staff"][number] }
  | { type: "edit-leave"; leave: ApprovedLeave; returnTo: "closures" }
  | { type: "resource"; resource?: SharedResource; returnTo?: "resources" }
  | { type: "view-resource"; resource: SharedResource }
  | { type: "view-closure"; block: BusinessClosure }
  | {
      type: "closure";
      block?: BusinessClosure;
      returnTo?: "closures";
    }
  | {
      type: "success";
      title: string;
      description: string;
      returnTo?: ReturnTo;
    };

const modes = [
  { value: "table", label: "Schedule table", icon: "list" },
  { value: "calendar", label: "Weekly calendar", icon: "calendar" },
] as const;

const savedMessages = {
  saveResource: ["Resource Saved", "Capacity and linked services are updated."],
  archiveResource: ["Resource Archived", "The resource is now marked as archived."],
  saveClosure: ["Closure Saved", "The closure is reflected in the schedule."],
  removeClosure: ["Closure Removed", "The blocked dates are available subject to the remaining booking rules."],
  saveShift: ["Shift Saved", "The shift and breaks are reflected in the schedule."],
  saveWeeklyShift: ["Shift Saved", "The working hours and breaks are reflected in the schedule."],
  addTimeOff: ["Time Off Saved", "Approved leave is reflected in the schedule."],
  editTimeOff: ["Time Off Saved", "Approved leave is reflected in the schedule."],
} as const;

export function AvailabilityView({
  basePath,
  slug,
  businessName,
  userName,
  userRole,
  metrics,
  scheduleWeek,
  schedule,
  scheduleStaff,
  management,
  canEdit,
}: {
  basePath: string;
  slug: string;
  businessName: string;
  userName?: string;
  userRole: WorkspaceRole;
  metrics: AvailabilityMetrics | null;
  scheduleWeek: ManilaWeekDay[];
  schedule: ActionResult<ScheduleView>;
  scheduleStaff?: string;
  management: ActionResult<AvailabilityManagementView>;
  canEdit: boolean;
}): React.JSX.Element {
  const router = useRouter();
  const [weekPending, startWeekTransition] = useTransition();
  const [saving, startSaveTransition] = useTransition();
  const [mutationError, setMutationError] = useState("");
  const [mode, setMode] = useState<Mode>("table");
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const tableMonday = scheduleWeek.at(0)?.dateKey ?? defaultWeek;
  const data = management.ok ? management.value : null;
  const activeResources = data?.resources.filter(({ archived }) => !archived) ?? [];
  const blocks: TimeBlock[] = [
    ...(data?.closures.map((closure): TimeBlock => ({
      ...closure, kind: "closure", target: allTargets, reason: closure.reason || "Business closure",
    })) ?? []),
    ...(data?.leaves.map((leave): TimeBlock => ({
      id: leave.id,
      kind: "leave",
      target: leave.staffId,
      startDate: leave.startDate,
      endDate: leave.endDate,
      allDay: true,
      startTime: "00:00",
      endTime: "24:00",
      reason: leave.reason || "Approved leave",
    })) ?? []),
  ];
  const closingDays = metrics?.closingDays ?? [];
  const closedWeekdays = toClosingWeekdays(closingDays);
  const liveCalendarStaff = schedule.ok ? toCalendarStaff(schedule.value.staff, scheduleWeek) : [];
  const unavailable = "Availability data unavailable";

  function navigateWeek(nextMonday: string): void {
    if (nextMonday === tableMonday) return;
    startWeekTransition(() => {
      const query = new URLSearchParams({ week: nextMonday });
      if (scheduleStaff) query.set("staff", scheduleStaff);
      router.push(`${basePath}/dashboard/availability?${query}`, { scroll: false });
    });
  }

  function closeDialog() {
    if (saving) return;
    setMutationError("");
    const returnTo =
      dialog && "returnTo" in dialog ? dialog.returnTo : undefined;
    setDialog(returnTo ? { type: returnTo } : null);
  }

  function finish(title: string, description: string, returnTo?: ReturnTo) {
    setDialog({ type: "success", title, description, returnTo });
  }

  function mutate(input: ManagementMutation) {
    if (saving) return;
    const returnTo = dialog && "returnTo" in dialog ? dialog.returnTo : undefined;
    setMutationError("");
    startSaveTransition(async () => {
      try {
        const result = await updateAvailabilityAction(slug, input);
        if (!result.ok) return setMutationError(result.error);
        const [title, description] = savedMessages[input.operation];
        finish(title, description, returnTo);
      } catch {
        setMutationError("The change could not be saved. Please try again.");
      }
    });
  }

  return (
    <div className="flex min-h-dvh flex-col bg-powder text-ink lg:h-dvh lg:flex-row lg:overflow-hidden">
      <MerchantSidebar
        basePath={basePath}
        businessName={businessName}
        userName={userName}
        userRole={userRole}
      />
      <div className="relative flex min-w-0 flex-1 flex-col lg:h-dvh lg:overflow-y-auto">
        <PageContent>
          <PageHeading
            title="Availability & Resources"
            description="Manage recurring shifts, temporary closures, and the resources services need."
            actions={canEdit && data ? (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="brand"
                  size="form"
                  onClick={() => setDialog({ type: "resource" })}
                >
                  <span aria-hidden="true">+</span> Add resource
                </Button>
                <Button
                  variant="secondary"
                  size="form"
                  onClick={() => setDialog({ type: "closure" })}
                >
                  <span aria-hidden="true">+</span> Add closure
                </Button>
              </div>
            ) : undefined}
          />

          <MetricGrid>
            <MetricCard
              featured
              icon="users"
              label="Staff on Schedule"
              value={metrics?.staffCount ?? "—"}
              caption={metrics ? "Active staff with shifts this week" : unavailable}
            />
            <MetricCard
              icon="layers"
              label="Shared Resources"
              value={metrics?.resourceCount ?? "—"}
              caption={metrics ? "Active rooms, chairs, and equipment" : unavailable}
            />
            <MetricCard
              icon="calendar"
              label="Upcoming Closures"
              value={metrics?.closureCount ?? "—"}
              caption={metrics?.closureCaption ?? unavailable}
            />
            <MetricCard
              icon="clock"
              label="Weekly Closing Days"
              value={metrics ? closingDays.length > 1 ? closingDays.length : closingDays[0] ?? "None" : "—"}
              caption={metrics ? closingDays.length > 1 ? closingDays.join(", ") : "Unavailable for new bookings" : unavailable}
            />
          </MetricGrid>

          <Surface data-tutorial-target="availability-controls" className={`${surfaceClass} @container`}>
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline p-4 sm:p-6">
              {mode === "table" ? (
                <div className="flex items-center gap-2">
                  <Icon name="users" className="size-5 text-glyph" />
                  <h2 className="text-base font-semibold leading-6 text-ink">
                    Recurring Staff Shifts
                  </h2>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="outline"
                    aria-label="Previous week"
                    className="size-10 p-0!"
                    disabled={weekPending}
                    onClick={() => navigateWeek(moveWeek(tableMonday, -1))}
                  >
                    <Icon name="chevron-left" className="size-4" />
                  </Button>
                  <h2
                    aria-live="polite"
                    className="text-base font-semibold leading-6 text-ink"
                  >
                    {weekLabel(scheduleWeek)}
                  </h2>
                  <Button
                    variant="outline"
                    aria-label="Next week"
                    className="size-10 p-0!"
                    disabled={weekPending}
                    onClick={() => navigateWeek(moveWeek(tableMonday, 1))}
                  >
                    <Icon name="chevron-right" className="size-4" />
                  </Button>
                </div>
              )}
              <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
                {mode === "table" ? (
                  <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                    <label
                      htmlFor="availability-week"
                      className="text-sm font-semibold text-muted"
                    >
                      Week
                    </label>
                    <SelectField
                      id="availability-week"
                      compact
                      className="w-60 flex-none"
                      value={tableMonday}
                      disabled={weekPending}
                      onChange={(value) => navigateWeek(value)}
                      options={[-3, -2, -1, 0, 1, 2, 3].map((offset) => {
                        const value = moveWeek(tableMonday, offset);
                        return {
                          value,
                          label: weekLabel(getWeek(value), true),
                        };
                      })}
                    />
                    {scheduleStaff && (
                      <Link className={buttonClasses({ variant: "outline", size: "md" })}
                        href={`${basePath}/dashboard/availability?${new URLSearchParams({ week: tableMonday })}`} scroll={false}>
                        Show all staff
                      </Link>
                    )}
                  </div>
                ) : (
                  canEdit && schedule.ok && schedule.value.staff[0] ? (
                    <Button
                      variant="brand-outline"
                      onClick={() => {
                        const firstStaff = schedule.value.staff[0];
                        if (firstStaff) setDialog({ type: "dated-shift", member: firstStaff });
                      }}
                    >
                      Edit weekly shifts
                    </Button>
                  ) : null
                )}
                <div
                  className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-xl border border-hairline bg-mist p-1"
                  role="group"
                  aria-label="Schedule view"
                >
                  {modes.map(({ value, label, icon }) => (
                    <Button
                      key={value}
                      variant={mode === value ? "brand" : "ghost"}
                      aria-pressed={mode === value}
                      className="gap-1.5 rounded-lg px-2.5! text-xs sm:px-3! sm:text-sm"
                      onClick={() => setMode(value)}
                    >
                      <Icon name={icon} className="size-4" />
                      {label}
                    </Button>
                  ))}
                </div>
              </div>
            </div>

            {mode === "table" ? (
              <div aria-busy={weekPending}>
                {schedule.ok
                  ? <ScheduleTable week={scheduleWeek} staff={schedule.value.staff} filtered={Boolean(scheduleStaff)}
                    onStaffAction={canEdit ? (type, member) => setDialog({ type, member }) : undefined} />
                  : <p role="alert" className="p-4 text-sm text-danger sm:p-6">{schedule.error}</p>}
              </div>
            ) : (
              <div aria-busy={weekPending}>
                {schedule.ok ? (
                  <WeeklyCalendar
                    week={scheduleWeek}
                    staff={liveCalendarStaff}
                    blocks={blocks}
                    resources={activeResources}
                    closedDays={closedWeekdays}
                  />
                ) : (
                  <p role="alert" className="p-4 text-sm text-danger sm:p-6">{schedule.error}</p>
                )}
              </div>
            )}

            <p className="border-t border-hairline px-4 py-3 text-xs leading-5 text-muted sm:px-6">
              {MANILA_TIMEZONE} (UTC+8) · {mode === "table"
                ? "Approved leave and closures override scheduled shifts."
                : `Lunch: ${lunch.start}–${lunch.end} · Dated leave and closures override recurring shifts.`}
            </p>
          </Surface>

          {management.ok ? <AvailabilityManagement
            resources={activeResources}
            services={management.value.services}
            upcoming={management.value.upcoming}
            onManageResources={() => setDialog({ type: "resources" })}
            onManageClosures={() => setDialog({ type: "closures" })}
            onOpenResource={(resource) => setDialog({ type: canEdit ? "resource" : "view-resource", resource })}
            onOpenClosure={(block) => setDialog({ type: canEdit ? "closure" : "view-closure", block })}
          /> : <p role="alert" className="text-sm text-danger">{management.error}</p>}
        </PageContent>
      </div>

      <AvailabilitySavingContext value={saving}>
        {(dialog?.type === "view-resource" || dialog?.type === "view-closure") && data && (
          <AvailabilityRecordDetails selection={dialog} services={data.services} onClose={closeDialog} />
        )}
        {dialog?.type === "dated-shift" && (
          <StaffShiftEditor member={dialog.member} staff={schedule.ok ? schedule.value.staff : [dialog.member]}
            week={scheduleWeek} monday={tableMonday} mutationError={mutationError} onClose={closeDialog} onMutate={mutate} />
        )}
        {dialog?.type === "staff-leave" && (
          <StaffTimeOffEditor member={dialog.member} monday={tableMonday} mutationError={mutationError} onClose={closeDialog} onMutate={mutate} />
        )}
        {dialog?.type === "edit-leave" && (
          <StaffTimeOffEditor member={{ id: dialog.leave.staffId, name: dialog.leave.staffName }} leave={dialog.leave}
            monday={tableMonday} mutationError={mutationError} onClose={closeDialog} onMutate={mutate} />
        )}
        {dialog?.type === "resources" && data && (
          <ResourceList
            resources={data.resources}
            services={data.services}
            onClose={closeDialog}
            onAdd={canEdit ? () => setDialog({ type: "resource", returnTo: "resources" }) : undefined}
            onEdit={canEdit ? (resource) => setDialog({ type: "resource", resource, returnTo: "resources" }) : undefined}
          />
        )}
        {dialog?.type === "resource" && data && (
          <ResourceEditor
            resource={dialog.resource}
            services={data.services}
            mutationError={mutationError}
            onClose={closeDialog}
            onMutate={mutate}
          />
        )}
        {dialog?.type === "closures" && data && (
          <ClosureList
            blocks={[...data.closures, ...data.resourceClosures]}
            leaves={data.leaves}
            onClose={closeDialog}
            onAdd={canEdit ? () => setDialog({ type: "closure", returnTo: "closures" }) : undefined}
            onEdit={canEdit ? (block) => setDialog({ type: "closure", block, returnTo: "closures" }) : undefined}
            onEditLeave={canEdit ? (leave) => setDialog({ type: "edit-leave", leave, returnTo: "closures" }) : undefined}
          />
        )}
        {dialog?.type === "closure" && (
          <ClosureEditor
            block={dialog.block}
            resources={data?.resources.filter(({ archived }) => !archived) ?? []}
            mutationError={mutationError}
            onClose={closeDialog}
            onMutate={mutate}
          />
        )}
      </AvailabilitySavingContext>
      {(saving || weekPending) && <MascotLoadingDialog label={saving ? "Saving availability…" : "Loading availability…"} />}
      {!saving && dialog?.type === "success" && (
        <SuccessFeedbackModal
          isOpen
          title={dialog.title}
          description={dialog.description}
          onClose={closeDialog}
        />
      )}
    </div>
  );
}
