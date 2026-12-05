import { useState } from "react";
import type { FormEvent } from "react";
import { CheckboxDropdown } from "@/components/admin/checkbox-dropdown";
import { inputClasses } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { resourceTypes } from "./availability-data";
import type { ManagementMutation, SharedResource as Resource } from "@/features/availability";
import { DiscardChangesDialog } from "@/components/ui/discard-changes-dialog";
import { AvailabilityConfirmation, AvailabilityDialog, DialogButtons, FormError, labelClass } from "./availability-ui";

export function ResourceEditor({ resource, services, mutationError, onClose, onMutate }: {
  resource?: Resource;
  services: { id: string; name: string }[];
  mutationError: string;
  onClose: () => void;
  onMutate: (input: ManagementMutation) => void;
}): React.JSX.Element {
  const [name, setName] = useState(resource?.name ?? "");
  const [type, setType] = useState<Resource["type"]>(resource?.type ?? "chair");
  const [capacity, setCapacity] = useState(String(resource?.capacity ?? 1));
  const [serviceIds, setServiceIds] = useState(resource?.serviceIds ?? []);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState<"discard" | "archive" | null>(null);

  function requestClose() {
    const originalServices = resource?.serviceIds ?? [];
    const changed = name.trim() !== (resource?.name ?? "").trim() ||
      type !== (resource?.type ?? "chair") || Number(capacity) !== (resource?.capacity ?? 1) ||
      serviceIds.length !== originalServices.length || serviceIds.some((id) => !originalServices.includes(id));
    if (changed) setConfirm("discard");
    else onClose();
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) return setError("Enter a resource name.");
    const count = Number(capacity);
    if (!Number.isSafeInteger(count) || count < 1) return setError("Enter a whole-number capacity of at least 1.");
    if (!serviceIds.length) return setError("Select at least one eligible service.");
    setError("");
    onMutate({ operation: "saveResource", id: resource?.id, name: trimmedName, type, capacity: count, serviceIds });
  }

  if (confirm === "discard") {
    return <DiscardChangesDialog onKeepEditing={() => setConfirm(null)} onDiscard={onClose} />;
  }

  if (resource && confirm === "archive") {
    return <AvailabilityConfirmation title="Archive Resource?" warning
      description="New bookings can no longer be assigned to this pool. Existing bookings are retained."
      error={mutationError} onClose={() => setConfirm(null)}
      action={{ label: "Archive resource", onSelect: () => onMutate({ operation: "archiveResource", id: resource.id }) }} />;
  }

  return (
    <AvailabilityDialog title={resource ? "Edit Shared Resource" : "Add Shared Resource"}
      description="Link a room, chair, or piece of equipment to eligible services." onClose={requestClose} onSubmit={save}
      footer={<DialogButtons onCancel={requestClose} submit="Save resource"
        destructive={resource ? { label: "Archive resource", onSelect: () => setConfirm("archive") } : undefined} />}>
      <FormError message={error || mutationError} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="min-w-0">
          <label className={labelClass} htmlFor="availability-resource-name">Resource name</label>
          <input id="availability-resource-name" className={inputClasses()} value={name} required maxLength={80}
            placeholder="e.g. Chair C" onChange={(event) => setName(event.target.value)} />
        </div>
        <div className="min-w-0">
          <label className={labelClass} htmlFor="availability-resource-type">Resource type</label>
          <SelectField id="availability-resource-type" value={type} options={resourceTypes} onChange={setType} />
        </div>
        <div className="min-w-0">
          <label className={labelClass} htmlFor="availability-resource-capacity">Capacity</label>
          <input id="availability-resource-capacity" className={`${inputClasses()} tabular-nums`} type="number" min={1} step={1} required
            aria-describedby="availability-capacity-note" value={capacity} onChange={(event) => setCapacity(event.target.value)} />
          <p id="availability-capacity-note" className="mt-1.5 text-xs text-muted">Number of units in this resource pool.</p>
        </div>
      </div>
      <CheckboxDropdown label="Eligible services" description="Choose which services can use this resource."
        options={services} value={serviceIds} onChange={setServiceIds} selectedLabel="Linked services"
        selectionSummary={(count) => count ? `${count} selected` : "Select services"} emptyMessage="No services available." />
    </AvailabilityDialog>
  );
}
