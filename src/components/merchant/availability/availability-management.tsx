import { Icon } from "@/components/admin/icon";
import { StatusPill, Surface } from "@/components/admin/primitives";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { blockDateLabel, formatBlockDate } from "./availability-calendar";
import type { ApprovedLeave, AvailabilityManagementView, BusinessClosure, SharedResource as Resource } from "@/features/availability";
import { AvailabilityDialog, RowActions, surfaceClass, tableHeaderClass, tableRowClass } from "./availability-ui";
import { EmptyState } from "@/components/ui/empty-state";
import { StackTable } from "@/components/ui/stack-table";
import { resourceTypes } from "./availability-data";

const headSpace = "px-3 py-3 sm:px-5";
const cellSpace = "px-3 py-3.5 sm:px-5";

type Services = AvailabilityManagementView["services"];

function linkedServiceNames(resource: Resource, services: Services): string {
  return services.filter(({ id }) => resource.serviceIds.includes(id)).map(({ name }) => name).join(", ") || "—";
}

function ResourceTable({ resources, services, managed, onEdit, onOpen }: {
  resources: Resource[];
  services: Services;
  managed?: boolean;
  onEdit?: (resource: Resource) => void;
  onOpen?: (resource: Resource) => void;
}) {
  const empty = <EmptyState compact title="No Shared Resources Yet" description="Rooms, chairs and equipment you add show up here." />;
  if (!resources.length && !managed) return empty;
  return (
    <StackTable className="w-full table-fixed text-left text-sm">
      <caption className="sr-only">Shared resource pools and service links</caption>
      <thead>
        <tr className={tableHeaderClass}>
          <th scope="col" className={cn(headSpace, managed ? "w-1/4" : "w-[34%]")}>Resource</th>
          <th scope="col" className={headSpace}>Linked Service</th>
          <th scope="col" className="w-19 px-2 py-3 text-center sm:w-25">Capacity</th>
          {managed && <>
            <th scope="col" className="w-24 px-2 py-3">Status</th>
            <th scope="col" className="w-19 px-2 py-3 text-center">Action</th>
          </>}
        </tr>
      </thead>
      <tbody className="divide-y divide-hairline">
        {!resources.length && <tr><td colSpan={5}>{empty}</td></tr>}
        {resources.map((resource) => (
            <tr key={resource.id} className={cn(tableRowClass, onOpen && "relative cursor-pointer")}>
              <th scope="row" className={cn(cellSpace, "wrap-anywhere font-semibold text-ink")}>
                {onOpen ? (
                  <>
                    {resource.name}
                    <button type="button" aria-haspopup="dialog" aria-label={resource.name} onClick={() => onOpen(resource)}
                      className="absolute inset-0 z-1 w-full focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-burnt" />
                  </>
                ) : resource.name}
              </th>
              <td className={cn(cellSpace, "break-words text-muted")}>{linkedServiceNames(resource, services)}</td>
              <td className="px-2 py-3.5 font-semibold wrap-anywhere tabular-nums text-ink">
                <span className="block text-center max-md:justify-self-stretch!">{resource.capacity}</span>
              </td>
              {managed && <>
                <td className="px-2 py-3.5"><StatusPill tone={resource.archived ? "neutral" : "success"}>{resource.archived ? "Archived" : "Active"}</StatusPill></td>
                <td className="px-2 text-center">{onEdit && !resource.archived ? <RowActions label={`Actions for ${resource.name}`} actions={[
                  { label: "Edit resource", onSelect: () => onEdit(resource) },
                ]} /> : <span className="text-muted">—</span>}</td>
              </>}
            </tr>
        ))}
      </tbody>
    </StackTable>
  );
}

export function AvailabilityManagement({ resources, services, upcoming, onManageResources, onManageClosures, onOpenResource, onOpenClosure }: {
  resources: Resource[];
  services: Services;
  upcoming: BusinessClosure[];
  onManageResources: () => void;
  onManageClosures: () => void;
  onOpenResource: (resource: Resource) => void;
  onOpenClosure: (block: BusinessClosure) => void;
}): React.JSX.Element {
  return (
    <div className="grid items-start gap-5 xl:grid-cols-2">
      <Surface className={surfaceClass}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline p-4 sm:px-6">
          <h2 className="text-base font-semibold leading-6 text-ink">Shared Resources</h2>
          <Button variant="outline" onClick={onManageResources}>Manage resources</Button>
        </div>
        <ResourceTable resources={resources} services={services} onOpen={onOpenResource} />
      </Surface>
      <Surface className={surfaceClass}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline p-4 sm:px-6">
          <h2 className="text-base font-semibold leading-6 text-ink">Upcoming Closures</h2>
          <Button variant="outline" onClick={onManageClosures}>Manage closures</Button>
        </div>
        {upcoming.length ? (
          <ul className="divide-y divide-hairline">
            {upcoming.map((block) => (
              <li key={block.id}>
                <button type="button" aria-haspopup="dialog" onClick={() => onOpenClosure(block)}
                  className="flex w-full items-start gap-3 px-4 py-4 text-left transition-colors hover:bg-mist focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-burnt sm:px-6">
                  <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-brand-tint text-burnt"><Icon name="calendar" className="size-5" /></span>
                  <span className="min-w-0">
                    <span className="block wrap-anywhere text-sm font-semibold text-ink">
                      {block.startDate === block.endDate ? formatBlockDate(block.startDate) : blockDateLabel(block)}
                      {block.reason && ` · ${block.reason}`}
                    </span>
                    <span className="mt-1 block text-xs text-muted">All staff and resources unavailable for bookings</span>
                    {!block.allDay && <span className="mt-1 block text-xs tabular-nums text-muted">{block.startTime}–{block.endTime}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : <EmptyState compact title="No Upcoming Closures" description="Business closures you add show up here." />}
      </Surface>
    </div>
  );
}

export function AvailabilityRecordDetails({ selection, services, onClose }: {
  selection: { type: "view-resource"; resource: Resource } | { type: "view-closure"; block: BusinessClosure };
  services: Services;
  onClose: () => void;
}): React.JSX.Element {
  const isResource = selection.type === "view-resource";
  const fields = selection.type === "view-resource" ? [
    ["Resource", selection.resource.name],
    ["Resource type", resourceTypes.find(({ value }) => value === selection.resource.type)?.label ?? selection.resource.type],
    ["Linked Service", linkedServiceNames(selection.resource, services)],
    ["Capacity", selection.resource.capacity],
    ["Status", selection.resource.archived ? "Archived" : "Active"],
  ] : [
    ["Date", blockDateLabel(selection.block)],
    ["Time", selection.block.allDay ? "All day" : `${selection.block.startTime}–${selection.block.endTime}`],
    ["Applied To", "All staff and resources"],
    ["Reason", selection.block.reason || "—"],
  ];

  return (
    <AvailabilityDialog title={isResource ? "Resource Details" : "Closure Details"}
      description={isResource ? "View the shared resource and its service links." : "View the business closure in Manila time."}
      onClose={onClose} footer={<Button variant="secondary" onClick={onClose}>Close</Button>}>
      <dl className="grid gap-4 sm:grid-cols-2">
        {fields.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-sm font-semibold text-muted">{label}</dt>
            <dd className="mt-1 wrap-anywhere text-sm text-ink">{value}</dd>
          </div>
        ))}
      </dl>
    </AvailabilityDialog>
  );
}

export function ResourceList({ resources, services, onClose, onAdd, onEdit }: {
  resources: Resource[];
  services: Services;
  onClose: () => void;
  onAdd?: () => void;
  onEdit?: (resource: Resource) => void;
}): React.JSX.Element {
  return (
    <AvailabilityDialog wide title="Shared Resource Pools"
      description="Manage which services use each resource and how many simultaneous bookings it supports." onClose={onClose}
      footer={<><Button variant="secondary" onClick={onClose}>Close</Button>{onAdd && <Button variant="brand" onClick={onAdd}>Add resource</Button>}</>}>
      <div className="rounded-xl border border-hairline"><ResourceTable resources={resources} services={services} managed onEdit={onEdit} /></div>
    </AvailabilityDialog>
  );
}

export function ClosureList({ blocks, leaves, onClose, onAdd, onEdit, onEditLeave }: {
  blocks: BusinessClosure[];
  leaves: ApprovedLeave[];
  onClose: () => void;
  onAdd?: () => void;
  onEdit?: (block: BusinessClosure) => void;
  onEditLeave?: (leave: ApprovedLeave) => void;
}): React.JSX.Element {
  const rows = [
    ...blocks.map((record) => ({ kind: "closure" as const, record })),
    ...leaves.map((record) => ({ kind: "leave" as const, record })),
  ].sort((a, b) => a.record.startDate.localeCompare(b.record.startDate));
  return (
    <AvailabilityDialog wide title="Closures & Approved Leave"
      description="View business closures and approved staff leave." onClose={onClose}
      footer={<><Button variant="secondary" onClick={onClose}>Close</Button>{onAdd && <Button variant="brand" onClick={onAdd}>Add closure</Button>}</>}>
        <div className="rounded-xl border border-hairline">
          <StackTable className="w-full table-fixed text-left text-sm">
            <caption className="sr-only">Closures and approved leave</caption>
            <thead><tr className={tableHeaderClass}>
              <th scope="col" className={cn(headSpace, "w-[34%]")}>Date</th>
              <th scope="col" className={headSpace}>Type</th>
              <th scope="col" className={headSpace}>Applied To</th>
              <th scope="col" className="w-19 px-2 py-3 text-center">Action</th>
            </tr></thead>
            <tbody className="divide-y divide-hairline">
              {!rows.length && <tr><td colSpan={4}>
                <EmptyState compact title="Nothing Scheduled" description="Business closures and approved leave show up here." />
              </td></tr>}
              {rows.map((row) => {
                const { record } = row;
                const isClosure = row.kind === "closure";
                const appliesTo = isClosure ? (row.record.resourceName ?? "All staff and resources") : row.record.staffName;
                const edit = row.kind === "closure"
                  ? onEdit && (() => onEdit(row.record))
                  : onEditLeave && (() => onEditLeave(row.record));
                return (
                  <tr key={`${row.kind}-${record.id}`} className={tableRowClass}>
                    <th scope="row" className={cn(cellSpace, "font-medium text-ink")}>
                      {blockDateLabel(record)}
                      {row.kind === "closure" && !row.record.allDay &&
                        <span className="mt-1 block text-xs tabular-nums text-muted">{row.record.startTime}–{row.record.endTime}</span>}
                    </th>
                    <td className={cn(cellSpace, "wrap-anywhere text-body")}>
                      {isClosure ? (row.record.resourceName ? "Resource closure" : "Business closure") : "Approved leave"}
                      {record.reason && <span className="mt-1 block text-xs text-muted">{record.reason}</span>}
                    </td>
                    <td className={cn(cellSpace, "wrap-anywhere text-muted")}>{appliesTo}</td>
                    <td className="px-2 text-center">{edit ? <RowActions label={`Actions for ${record.reason || blockDateLabel(record)}`} actions={[
                      { label: isClosure ? "Edit closure" : "Edit leave", onSelect: edit },
                    ]} /> : <span className="text-muted">—</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </StackTable>
        </div>
    </AvailabilityDialog>
  );
}
