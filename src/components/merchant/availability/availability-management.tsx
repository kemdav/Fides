import { Icon } from "@/components/admin/icon";
import { StatusPill, Surface } from "@/components/admin/primitives";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { blockDateLabel, formatBlockDate } from "./availability-calendar";
import type { AvailabilityManagementView, BusinessClosure, SharedResource as Resource } from "@/features/availability";
import { AvailabilityDialog, RowActions, surfaceClass, tableHeaderClass, tableRowClass } from "./availability-ui";
import { EmptyState } from "@/components/ui/empty-state";
import { StackTable } from "@/components/ui/stack-table";

const headSpace = "px-3 py-3 sm:px-5";
const cellSpace = "px-3 py-3.5 sm:px-5";

type Services = AvailabilityManagementView["services"];

function ResourceTable({ resources, services, showStatus, onEdit }: {
  resources: Resource[];
  services: Services;
  showStatus?: boolean;
  onEdit?: (resource: Resource) => void;
}) {
  if (!resources.length) return <EmptyState compact title="No shared resources yet" description="Rooms, chairs and equipment you add show up here." />;
  return (
    <StackTable className="w-full table-fixed text-left text-sm">
      <caption className="sr-only">Shared resource pools and service links</caption>
      <thead>
        <tr className={tableHeaderClass}>
          <th scope="col" className={cn(headSpace, "w-[34%]")}>Resource</th>
          <th scope="col" className={headSpace}>Linked service</th>
          <th scope="col" className="w-19 px-2 py-3 text-right sm:w-25 sm:pr-5">Capacity</th>
          {onEdit && <th scope="col" className="w-12 px-1 py-3 text-right sm:w-16"><span className="sr-only">Action</span></th>}
        </tr>
      </thead>
      <tbody className="divide-y divide-hairline">
        {resources.map((resource) => {
          const linked = services.filter(({ id }) => resource.serviceIds.includes(id)).map(({ name }) => name);
          return (
            <tr key={resource.id} className={tableRowClass}>
              <th scope="row" className={cn(cellSpace, "wrap-anywhere font-semibold text-ink")}>
                {resource.name}
                {showStatus && <StatusPill tone={resource.archived ? "neutral" : "success"} className="mt-1 w-fit flex! whitespace-normal!">{resource.archived ? "Archived" : "Active"}</StatusPill>}
              </th>
              <td className={cn(cellSpace, "break-words text-muted")}>{linked.join(", ") || "—"}</td>
              <td className="px-2 py-3.5 text-right font-semibold wrap-anywhere tabular-nums text-ink sm:pr-5">{resource.capacity}</td>
              {onEdit && <td className="px-1 text-center">{!resource.archived && <RowActions label={`Actions for ${resource.name}`} actions={[
                { label: "Edit resource", onSelect: () => onEdit(resource) },
              ]} />}</td>}
            </tr>
          );
        })}
      </tbody>
    </StackTable>
  );
}

export function AvailabilityManagement({ resources, services, upcoming, onManageResources, onManageClosures }: {
  resources: Resource[];
  services: Services;
  upcoming: BusinessClosure[];
  onManageResources: () => void;
  onManageClosures: () => void;
}): React.JSX.Element {
  return (
    <div className="grid items-start gap-5 xl:grid-cols-2">
      <Surface className={surfaceClass}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline p-4 sm:px-6">
          <h2 className="text-base font-semibold leading-6 text-ink">Shared resources</h2>
          <Button variant="outline" onClick={onManageResources}>Manage resources</Button>
        </div>
        <ResourceTable resources={resources} services={services} />
      </Surface>
      <Surface className={surfaceClass}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline p-4 sm:px-6">
          <h2 className="text-base font-semibold leading-6 text-ink">Upcoming closures</h2>
          <Button variant="outline" onClick={onManageClosures}>Manage closures</Button>
        </div>
        {upcoming.length ? (
          <ul className="divide-y divide-hairline">
            {upcoming.map((block) => (
              <li key={block.id} className="flex items-start gap-3 px-4 py-4 sm:px-6">
                <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-blush text-burnt"><Icon name="calendar" className="size-5" /></span>
                <div className="min-w-0">
                  <p className="wrap-anywhere text-sm font-semibold text-ink">
                    {block.startDate === block.endDate ? formatBlockDate(block.startDate) : blockDateLabel(block)}
                    {block.reason && ` · ${block.reason}`}
                  </p>
                  <p className="mt-1 text-xs text-muted">All staff and resources unavailable for bookings</p>
                  {!block.allDay && <p className="mt-1 text-xs tabular-nums text-muted">{block.startTime}–{block.endTime}</p>}
                </div>
              </li>
            ))}
          </ul>
        ) : <EmptyState compact title="No upcoming closures" description="Business closures you add show up here." />}
      </Surface>
    </div>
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
    <AvailabilityDialog wide title="Shared resource pools"
      description="Manage which services use each resource and how many simultaneous bookings it supports." onClose={onClose}
      footer={<><Button variant="secondary" onClick={onClose}>Close</Button>{onAdd && <Button variant="brand" onClick={onAdd}>Add resource</Button>}</>}>
      <div className="rounded-xl border border-hairline"><ResourceTable resources={resources} services={services} showStatus onEdit={onEdit} /></div>
    </AvailabilityDialog>
  );
}

export function ClosureList({ blocks, onClose, onAdd, onEdit }: {
  blocks: BusinessClosure[];
  onClose: () => void;
  onAdd?: () => void;
  onEdit?: (block: BusinessClosure) => void;
}): React.JSX.Element {
  return (
    <AvailabilityDialog wide title="Business closures"
      description="View full-day and timed closures that apply to the whole business." onClose={onClose}
      footer={<><Button variant="secondary" onClick={onClose}>Close</Button>{onAdd && <Button variant="brand" onClick={onAdd}>Add closure</Button>}</>}>
      {blocks.length ? (
        <div className="rounded-xl border border-hairline">
          <StackTable className="w-full table-fixed text-left text-sm">
            <caption className="sr-only">Business closures</caption>
            <thead><tr className={tableHeaderClass}>
              <th scope="col" className={cn(headSpace, "w-[34%]")}>Date</th>
              <th scope="col" className={headSpace}>Reason</th>
              {onEdit && <th scope="col" className="w-12 sm:w-16"><span className="sr-only">Action</span></th>}
            </tr></thead>
            <tbody className="divide-y divide-hairline">
              {blocks.map((block) => (
                <tr key={block.id} className={tableRowClass}>
                  <th scope="row" className={cn(cellSpace, "font-medium text-ink")}>
                    {blockDateLabel(block)}
                    {!block.allDay && <span className="mt-1 block text-xs tabular-nums text-muted">{block.startTime}–{block.endTime}</span>}
                  </th>
                  <td className={cn(cellSpace, "wrap-anywhere text-body")}>
                    {block.reason || "—"}
                  </td>
                  {onEdit && <td className="text-center"><RowActions label={`Actions for ${block.reason || blockDateLabel(block)}`} actions={[
                    { label: "Edit closure", onSelect: () => onEdit(block) },
                  ]} /></td>}
                </tr>
              ))}
            </tbody>
          </StackTable>
        </div>
      ) : <EmptyState compact title="Nothing scheduled" description="No business closures have been scheduled." />}
    </AvailabilityDialog>
  );
}
