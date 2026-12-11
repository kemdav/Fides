"use client";

import type { SaveServiceInput } from "@/features/services/schema";
import { ServicePhotoField } from "./service-photo-field";
import { Button } from "@/components/ui/button";
import { CatalogDialog, catalogDialogBodyClass, catalogDialogErrorClass, catalogDialogFooterClass } from "./catalog-dialog";
import { hasSelectionChanged, useDiscardChanges } from "@/components/ui/discard-changes-dialog";
import * as React from "react";
import { useSyncOnChange } from "@/lib/use-sync-on-change";
import { CheckboxDropdown } from "@/components/admin/checkbox-dropdown";
import { fieldOutlineClasses } from "@/components/admin/fields";
import { Listbox } from "@/components/admin/listbox";
import type {
  AddonDTO,
  PackageDTO,
  ServiceCategoryDTO,
  ServiceDTO,
  StaffOptionDTO,
} from "@/types/services";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";

const fieldLabelClass = "mb-1.5 block text-sm font-semibold text-ink";
const fieldClass = `${fieldOutlineClasses} h-11 w-full text-sm text-ink placeholder:text-glyph`;
const invalidFieldClass = "border-danger bg-danger-bg/20 focus-visible:border-danger focus-visible:ring-danger/30";
const textareaClass = `${fieldOutlineClasses} w-full resize-none px-3 py-2.5 text-sm text-ink placeholder:text-glyph`;

function CatalogFormDialog({
  title,
  description,
  submitLabel,
  error,
  isLoading,
  dirty,
  onClose,
  onSubmit,
  onDelete,
  children,
}: {
  title: string;
  description: string;
  submitLabel: string;
  error: string | null;
  isLoading: boolean;
  dirty: boolean;
  onClose: () => void;
  onSubmit: React.FormEventHandler<HTMLFormElement>;
  onDelete?: () => void;
  children: React.ReactNode;
}) {
  const { requestClose, confirmation } = useDiscardChanges(dirty, onClose, isLoading);

  return (
    <>
    <CatalogDialog title={title} description={description} onClose={requestClose} busy={isLoading}>
        <form noValidate onSubmit={onSubmit} aria-busy={isLoading} className="flex min-h-0 flex-1 flex-col">
          <div data-checkbox-dropdown-boundary className={catalogDialogBodyClass}>
            {children}
          </div>
          {error && (
            <div className="shrink-0 px-4 pb-3 sm:px-6">
              <p role="alert" className={catalogDialogErrorClass}>{error}</p>
            </div>
          )}
          <footer className={catalogDialogFooterClass}>
            {onDelete && (
              <Button variant="danger" size="form" className="order-last w-full sm:order-none sm:mr-auto sm:w-auto" disabled={isLoading} onClick={onDelete}>
                Delete
              </Button>
            )}
            <Button variant="secondary" size="form" disabled={isLoading} onClick={requestClose}>
              Cancel
            </Button>
            <Button variant="brand" size="form" type="submit" disabled={isLoading}>
              {isLoading ? "Saving…" : submitLabel}
            </Button>
          </footer>
        </form>
    </CatalogDialog>
    {confirmation}
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Service Form Modal (Add / Edit)
// ─────────────────────────────────────────────────────────────────────────────

interface ServiceFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: Omit<SaveServiceInput, "tenantId">) => Promise<string | null>;
  onArchive?: (service: ServiceDTO) => void;
  onDelete?: (service: ServiceDTO) => void;
  initialService?: ServiceDTO | null;
  categories: ServiceCategoryDTO[];
  staff: StaffOptionDTO[];
  /** Active featured services excluding the service currently being edited. */
  otherFeaturedCount?: number;
  isLoading?: boolean;
}

export function ServiceFormModal({
  isOpen,
  onClose,
  onSubmit,
  onDelete,
  initialService,
  categories,
  staff,
  otherFeaturedCount = 0,
  isLoading = false,
}: ServiceFormModalProps) {
  const isEdit = Boolean(initialService);

  const [photo, setPhoto] = React.useState<File | null>();
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [durationInput, setDurationInput] = React.useState("60");
  const [bufferInput, setBufferInput] = React.useState("0");
  const [priceInput, setPriceInput] = React.useState("850");
  const [categoryId, setCategoryId] = React.useState<string | null>(null);
  const [selectedStaffIds, setSelectedStaffIds] = React.useState<string[]>([]);
  const [active, setActive] = React.useState(true);
  const [featured, setFeatured] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [invalidFields, setInvalidFields] = React.useState<{
    name?: boolean;
    photo?: boolean;
    duration?: boolean;
    price?: boolean;
    buffer?: boolean;
  }>({});

  useSyncOnChange([initialService, isOpen, categories, staff], () => {
    if (initialService) {
      setName(initialService.name);
      setDescription(initialService.description || "");
      setDurationInput(String(initialService.durationMinutes));
      setBufferInput(String(initialService.bufferMinutes));
      setPriceInput(String(initialService.priceCents / 100));
      setCategoryId(initialService.categoryId);
      setSelectedStaffIds(initialService.assignedStaffIds || []);
      setActive(initialService.active);
      setFeatured(initialService.featured);
    } else {
      setName("");
      setDescription("");
      setDurationInput("60");
      setBufferInput("0");
      setPriceInput("850");
      setCategoryId(categories[0]?.id || null);
      setSelectedStaffIds(staff.map((s) => s.id));
      setActive(true);
      setFeatured(false);
    }
    setPhoto(undefined);
    setError(null);
    setInvalidFields({});
  });

  if (!isOpen) return null;

  const parsedDuration = Number(durationInput);
  const parsedBuffer = bufferInput.trim() === "" ? 0 : Number(bufferInput);
  const parsedPrice = Number(priceInput);
  const hasPhoto = photo instanceof File || (photo === undefined && Boolean(initialService?.imageUrl));
  const featuredLimitReached = otherFeaturedCount >= 3;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextInvalid: typeof invalidFields = {};
    let firstError: string | null = null;

    if (!name.trim()) {
      nextInvalid.name = true;
      firstError ??= "Please provide a service title.";
    }
    if (!hasPhoto) {
      nextInvalid.photo = true;
      firstError ??= "Please upload a service photo.";
    }
    if (!durationInput.trim() || !Number.isInteger(parsedDuration) || parsedDuration <= 0) {
      nextInvalid.duration = true;
      firstError ??= "Duration must be a whole number greater than 0 minutes.";
    }
    if (!priceInput.trim() || !Number.isFinite(parsedPrice) || parsedPrice < 0) {
      nextInvalid.price = true;
      firstError ??= "Please enter a valid price.";
    }
    if (bufferInput.trim() !== "" && (!Number.isInteger(parsedBuffer) || parsedBuffer < 0)) {
      nextInvalid.buffer = true;
      firstError ??= "Buffer time must be 0 or more minutes.";
    }

    if (firstError) {
      setInvalidFields(nextInvalid);
      setError(firstError);
      return;
    }

    setInvalidFields({});
    setError(null);
    const saveError = await onSubmit({
      photo: photo instanceof File ? photo : undefined,
      id: initialService?.id,
      name: name.trim(),
      description: description.trim(),
      durationMinutes: parsedDuration,
      bufferMinutes: parsedBuffer,
      priceCents: Math.round(parsedPrice * 100),
      categoryId,
      staffIds: selectedStaffIds,
      active,
      featured: isEdit && active ? featured : false,
    });
    if (saveError) setError(saveError);
  };

  const allStaffSelected = staff.every((member) => selectedStaffIds.includes(member.id));
  const initialDurationStr = String(initialService?.durationMinutes ?? 60);
  const initialBufferStr = String(initialService?.bufferMinutes ?? 0);
  const initialPriceStr = String(initialService ? initialService.priceCents / 100 : 850);

  return (
    <CatalogFormDialog
      title={isEdit ? "Edit Service" : "Add Service"}
      description={
        isEdit
          ? "Update details, photo, pricing, and staff assignments."
          : "Add a new bookable service to your catalog."
      }
      submitLabel={isEdit ? "Save changes" : "Add service"}
      error={error}
      isLoading={isLoading}
      dirty={photo !== undefined || name !== (initialService?.name ?? "") || description !== (initialService?.description ?? "") ||
        durationInput !== initialDurationStr || bufferInput !== initialBufferStr || priceInput !== initialPriceStr ||
        categoryId !== (initialService ? initialService.categoryId : categories[0]?.id ?? null) ||
        hasSelectionChanged(selectedStaffIds, initialService ? initialService.assignedStaffIds ?? [] : staff.map(({ id }) => id)) ||
        active !== (initialService?.active ?? true) ||
        featured !== (initialService?.featured ?? false)}
      onClose={onClose}
      onSubmit={handleSubmit}
      onDelete={initialService && onDelete ? () => onDelete(initialService) : undefined}
    >
      {/* ── Basic details ─────────────────────────────────────────────── */}
      <section className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
          <div>
            <label htmlFor="service-name" className={fieldLabelClass}>
              Service title <span className="text-burnt">*</span>
            </label>
            <input
              id="service-name"
              type="text"
              required
              disabled={isLoading}
              aria-invalid={Boolean(invalidFields.name)}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (invalidFields.name) setInvalidFields((prev) => ({ ...prev, name: false }));
              }}
              placeholder="e.g. Signature haircut, Balayage"
              className={cn(fieldClass, "px-3", invalidFields.name && invalidFieldClass)}
            />
          </div>
          <Listbox
            id="service-category"
            label="Category"
            value={categoryId ?? ""}
            onChange={(id) => setCategoryId(id || null)}
            options={[
              { value: "", label: "Uncategorized" },
              ...(initialService?.categoryId && !categories.some(({ id }) => id === initialService.categoryId)
                ? [{ value: initialService.categoryId, label: `${initialService.categoryName ?? "Category"} (archived)` }]
                : []),
              ...categories.map((category) => ({ value: category.id, label: category.name })),
            ]}
          />
        </div>

        <div>
          <label htmlFor="service-description" className={fieldLabelClass}>
            Description <span className="font-normal text-muted">(optional)</span>
          </label>
          <textarea
            id="service-description"
            rows={3}
            disabled={isLoading}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe what is included in this service…"
            className={textareaClass}
          />
        </div>

        <ServicePhotoField
          key={initialService?.id ?? "new"}
          existingUrl={initialService?.imageUrl}
          photo={photo}
          invalid={Boolean(invalidFields.photo)}
          onChange={(nextPhoto) => {
            setPhoto(nextPhoto);
            if (invalidFields.photo) setInvalidFields((prev) => ({ ...prev, photo: false }));
          }}
          disabled={isLoading}
        />
      </section>

      {/* ── Duration & pricing ────────────────────────────────────────── */}
      <section className="space-y-3 border-t border-hairline pt-5">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
          Duration &amp; pricing
        </h3>
        <div className="grid gap-4 sm:grid-cols-3 sm:items-start">
          <div>
            <label htmlFor="service-duration" className={fieldLabelClass}>
              Duration (mins) <span className="text-burnt">*</span>
            </label>
            <input
              id="service-duration"
              type="number"
              min="5"
              step="5"
              required
              disabled={isLoading}
              aria-invalid={Boolean(invalidFields.duration)}
              value={durationInput}
              onChange={(e) => {
                setDurationInput(e.target.value);
                if (invalidFields.duration) setInvalidFields((prev) => ({ ...prev, duration: false }));
              }}
              className={cn(fieldClass, "px-3", invalidFields.duration && invalidFieldClass)}
            />
          </div>
          <div>
            <label htmlFor="service-price" className={fieldLabelClass}>
              Base price (₱ PHP) <span className="text-burnt">*</span>
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-glyph">
                ₱
              </span>
              <input
                id="service-price"
                type="number"
                min="0"
                step="0.01"
                required
                disabled={isLoading}
                aria-invalid={Boolean(invalidFields.price)}
                value={priceInput}
                onChange={(e) => {
                  setPriceInput(e.target.value);
                  if (invalidFields.price) setInvalidFields((prev) => ({ ...prev, price: false }));
                }}
                className={cn(fieldClass, "pl-8 pr-3", invalidFields.price && invalidFieldClass)}
              />
            </div>
          </div>
          <div>
            <label htmlFor="service-buffer" className={fieldLabelClass}>
              Buffer time (mins)
            </label>
            <input
              id="service-buffer"
              type="number"
              min="0"
              step="5"
              disabled={isLoading}
              aria-invalid={Boolean(invalidFields.buffer)}
              value={bufferInput}
              onChange={(e) => {
                setBufferInput(e.target.value);
                if (invalidFields.buffer) setInvalidFields((prev) => ({ ...prev, buffer: false }));
              }}
              placeholder="0"
              className={cn(fieldClass, "px-3", invalidFields.buffer && invalidFieldClass)}
            />
            <p className="mt-1 text-xs text-muted">Cleanup gap after booking</p>
          </div>
        </div>
      </section>

      {/* ── Staff & visibility ────────────────────────────────────────── */}
      <section className="space-y-4 border-t border-hairline pt-5">
        <CheckboxDropdown
          label="Eligible staff members"
          description="Choose staff who can provide this service."
          options={staff.map((member) => ({ id: member.id, name: member.fullName, description: member.title ?? undefined }))}
          value={selectedStaffIds}
          onChange={setSelectedStaffIds}
          disabled={isLoading}
          selectionSummary={(count) => count ? `${count} staff ${count === 1 ? "member" : "members"} selected` : "Select staff members"}
          selectedLabel="Selected staff members"
          emptyMessage="No active staff members available."
          bulkAction={staff.length > 0 ? {
            label: allStaffSelected ? "Deselect all" : "Select all",
            onClick: () => setSelectedStaffIds(allStaffSelected ? [] : staff.map((member) => member.id)),
          } : undefined}
        />

        <div className="flex items-center justify-between gap-3 rounded-lg border border-hairline bg-white p-4">
          <div>
            <span className="block text-sm font-semibold text-ink">
              Active on booking menu
            </span>
            <span className="block text-xs text-muted">
              When enabled, clients can browse and book this service online.
            </span>
          </div>
          <Switch
            label="Active on booking menu"
            checked={active}
            disabled={isLoading}
            onChange={() => {
              const next = !active;
              setActive(next);
              if (!next) setFeatured(false);
            }}
          />
        </div>

        {isEdit && (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-hairline bg-white p-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-ink">
                  Feature on storefront
                </span>
                <span className="rounded-full bg-mist px-2 py-0.5 text-xs font-semibold text-muted">
                  {otherFeaturedCount + (featured ? 1 : 0)} / 3 used
                </span>
              </div>
              <span className="mt-0.5 block text-xs text-muted">
                {!active
                  ? "Enable \"Active on booking menu\" to feature this service on your storefront."
                  : featuredLimitReached && !featured
                    ? "3 featured services are already selected. Turn off another featured service first."
                    : "Include this service in the 3 featured services shown on your storefront website."}
              </span>
            </div>
            <Switch
              label="Feature on storefront"
              checked={featured}
              disabled={isLoading || !active || (featuredLimitReached && !featured)}
              onChange={() => setFeatured((prev) => !prev)}
            />
          </div>
        )}
      </section>
    </CatalogFormDialog>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Package Form Modal (Add / Edit)
// ─────────────────────────────────────────────────────────────────────────────

interface PackageFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: {
    id?: string;
    name: string;
    description: string;
    priceCents: number;
    durationMinutes: number;
    serviceIds: string[];
    active: boolean;
  }) => Promise<void>;
  onArchive?: (pkg: PackageDTO) => void;
  onDelete?: (pkg: PackageDTO) => void;
  initialPackage?: PackageDTO | null;
  availableServices: ServiceDTO[];
  isLoading?: boolean;
}

export function PackageFormModal({
  isOpen,
  onClose,
  onSubmit,
  onDelete,
  initialPackage,
  availableServices,
  isLoading = false,
}: PackageFormModalProps) {
  const isEdit = Boolean(initialPackage);

  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [pricePesos, setPricePesos] = React.useState(1200);
  const [durationMinutes, setDurationMinutes] = React.useState(90);
  const [selectedServiceIds, setSelectedServiceIds] = React.useState<string[]>([]);
  const [active, setActive] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  useSyncOnChange([initialPackage, isOpen, availableServices], () => {
    if (initialPackage) {
      setName(initialPackage.name);
      setDescription(initialPackage.description || "");
      setPricePesos(initialPackage.priceCents / 100);
      setDurationMinutes(initialPackage.durationMinutes);
      setSelectedServiceIds(initialPackage.bundledServiceIds || []);
      setActive(initialPackage.active);
    } else {
      setName("");
      setDescription("");
      setPricePesos(1200);
      const defaultTwo = availableServices.slice(0, 2).map((s) => s.id);
      setSelectedServiceIds(defaultTwo);
      const defaultDuration = availableServices
        .slice(0, 2)
        .reduce((sum, s) => sum + s.durationMinutes, 0);
      setDurationMinutes(defaultDuration || 90);
      setActive(true);
    }
    setError(null);
  });

  if (!isOpen) return null;

  const toggleService = (serviceId: string) => {
    setSelectedServiceIds((prev) => {
      const next = prev.includes(serviceId)
        ? prev.filter((id) => id !== serviceId)
        : [...prev, serviceId];

      // Auto update duration if adding/removing
      const totalDur = availableServices
        .filter((s) => next.includes(s.id))
        .reduce((sum, s) => sum + s.durationMinutes, 0);
      if (totalDur > 0) {
        setDurationMinutes(totalDur);
      }
      return next;
    });
  };

  const regularTotalPrice = availableServices
    .filter((s) => selectedServiceIds.includes(s.id))
    .reduce((sum, s) => sum + s.priceCents, 0) / 100;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Please provide a package title.");
      return;
    }
    if (selectedServiceIds.length === 0) {
      setError("Please select at least one bundled service.");
      return;
    }
    if (pricePesos < 0 || isNaN(pricePesos)) {
      setError("Please enter a valid package price.");
      return;
    }

    setError(null);
    await onSubmit({
      id: initialPackage?.id,
      name: name.trim(),
      description: description.trim(),
      priceCents: Math.round(pricePesos * 100),
      durationMinutes: Number(durationMinutes) || 0,
      serviceIds: selectedServiceIds,
      active,
    });
  };

  return (
    <CatalogFormDialog
      title={isEdit ? "Edit Package" : "Add Package"}
      description="Bundle multiple services together at a special bundle price."
      submitLabel={isEdit ? "Save changes" : "Create Package"}
      error={error}
      isLoading={isLoading}
      dirty={name !== (initialPackage?.name ?? "") || description !== (initialPackage?.description ?? "") ||
        pricePesos !== (initialPackage ? initialPackage.priceCents / 100 : 1200) ||
        durationMinutes !== (initialPackage?.durationMinutes ?? (availableServices.slice(0, 2).reduce((sum, service) => sum + service.durationMinutes, 0) || 90)) ||
        hasSelectionChanged(selectedServiceIds, initialPackage ? initialPackage.bundledServiceIds ?? [] : availableServices.slice(0, 2).map(({ id }) => id)) ||
        active !== (initialPackage?.active ?? true)}
      onClose={onClose}
      onSubmit={handleSubmit}
      onDelete={initialPackage && onDelete ? () => onDelete(initialPackage) : undefined}
    >
      <div>
        <label htmlFor="package-name" className={fieldLabelClass}>
          Package title <span className="text-burnt">*</span>
        </label>
        <input
          id="package-name"
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. total glow makeover, bridal package"
          className={`${fieldClass} px-3`}
        />
      </div>

      <div>
        <label htmlFor="package-description" className={fieldLabelClass}>
          Description
        </label>
        <textarea
          id="package-description"
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Describe the benefits or inclusions of this package…"
          className={textareaClass}
        />
      </div>

      {/* Bundled Services Selection */}
      <div className="rounded-lg border border-hairline bg-mist p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-semibold text-ink">
            Bundled services <span className="text-burnt">*</span>
          </span>
          <span className="text-xs font-medium text-muted">
            {selectedServiceIds.length} selected
            {regularTotalPrice > 0 && ` (Regular: ₱${regularTotalPrice.toLocaleString("en-PH")})`}
          </span>
        </div>

        {availableServices.length === 0 ? (
          <EmptyState compact title="No Services to Bundle" description="Create an active service first." />
        ) : (
          <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
            {availableServices.map((srv) => {
              const checked = selectedServiceIds.includes(srv.id);
              return (
                <Checkbox
                  key={srv.id}
                  checked={checked}
                  onChange={() => toggleService(srv.id)}
                  className="w-full rounded-lg border border-hairline bg-white px-3 py-2 text-xs transition hover:bg-mist"
                  label={
                    <span className="flex min-w-0 flex-1 items-center justify-between gap-3">
                      <span className="truncate font-medium text-ink">{srv.name}</span>
                      <span className="shrink-0 text-right text-muted">
                        <span>{srv.durationMinutes} min</span> •{" "}
                        <span className="font-semibold text-body">{srv.priceFormatted}</span>
                      </span>
                    </span>
                  }
                />
              );
            })}
          </div>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="package-duration" className={fieldLabelClass}>
            Package duration (mins) <span className="text-burnt">*</span>
          </label>
          <input
            id="package-duration"
            type="number"
            min="10"
            step="5"
            required
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(Number(e.target.value))}
            className={`${fieldClass} px-3`}
          />
        </div>
        <div>
          <label htmlFor="package-price" className={fieldLabelClass}>
            Bundle price (₱ PHP) <span className="text-burnt">*</span>
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-glyph">
              ₱
            </span>
            <input
              id="package-price"
              type="number"
              min="0"
              step="0.01"
              required
              value={pricePesos}
              onChange={(e) => setPricePesos(Number(e.target.value))}
              className={`${fieldClass} pl-8 pr-3`}
            />
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 rounded-lg border border-hairline bg-white p-4">
        <div>
          <span className="text-sm font-semibold text-ink block">
            Active on booking menu
          </span>
          <span className="text-xs text-muted block">
            Make this package available for clients to book online.
          </span>
        </div>
        <Switch label="Active on booking menu" checked={active} onChange={() => setActive(!active)} />
      </div>
    </CatalogFormDialog>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Add-on Form Modal (Add / Edit)
// ─────────────────────────────────────────────────────────────────────────────

interface AddonFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: {
    id?: string;
    name: string;
    description: string;
    priceCents: number;
    durationMinutes: number;
    applicableServiceIds?: string[];
    active: boolean;
  }) => Promise<void>;
  onArchive?: (addon: AddonDTO) => void;
  onDelete?: (addon: AddonDTO) => void;
  initialAddon?: AddonDTO | null;
  availableServices: ServiceDTO[];
  isLoading?: boolean;
}

export function AddonFormModal({
  isOpen,
  onClose,
  onSubmit,
  onDelete,
  initialAddon,
  availableServices,
  isLoading = false,
}: AddonFormModalProps) {
  const isEdit = Boolean(initialAddon);

  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [pricePesos, setPricePesos] = React.useState(250);
  const [durationMinutes, setDurationMinutes] = React.useState(15);
  const [applyToAll, setApplyToAll] = React.useState(true);
  const [applicableServiceIds, setApplicableServiceIds] = React.useState<string[]>([]);
  const [active, setActive] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  useSyncOnChange([initialAddon, isOpen], () => {
    if (initialAddon) {
      setName(initialAddon.name);
      setDescription(initialAddon.description || "");
      setPricePesos(initialAddon.priceCents / 100);
      setDurationMinutes(initialAddon.durationMinutes);
      setActive(initialAddon.active);
      if (initialAddon.linkedServiceIds.length > 0) {
        setApplyToAll(false);
        setApplicableServiceIds(initialAddon.linkedServiceIds);
      } else {
        setApplyToAll(true);
        setApplicableServiceIds([]);
      }
    } else {
      setName("");
      setDescription("");
      setPricePesos(250);
      setDurationMinutes(15);
      setApplyToAll(true);
      setApplicableServiceIds([]);
      setActive(true);
    }
    setError(null);
  });

  if (!isOpen) return null;

  const toggleService = (serviceId: string) => {
    setApplicableServiceIds((prev) =>
      prev.includes(serviceId)
        ? prev.filter((id) => id !== serviceId)
        : [...prev, serviceId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Please provide an add-on title.");
      return;
    }
    if (pricePesos < 0 || isNaN(pricePesos)) {
      setError("Please enter a valid extra price.");
      return;
    }

    setError(null);
    await onSubmit({
      id: initialAddon?.id,
      name: name.trim(),
      description: description.trim(),
      priceCents: Math.round(pricePesos * 100),
      durationMinutes: Number(durationMinutes) || 0,
      applicableServiceIds: applyToAll ? [] : applicableServiceIds,
      active,
    });
  };

  return (
    <CatalogFormDialog
      title={isEdit ? "Edit Add-On" : "Add Add-On"}
      description="Optional upgrades or extras clients can attach to their appointment."
      submitLabel={isEdit ? "Save changes" : "Add Add-on"}
      error={error}
      isLoading={isLoading}
      dirty={name !== (initialAddon?.name ?? "") || description !== (initialAddon?.description ?? "") ||
        pricePesos !== (initialAddon ? initialAddon.priceCents / 100 : 250) ||
        durationMinutes !== (initialAddon?.durationMinutes ?? 15) ||
        applyToAll !== !initialAddon?.linkedServiceIds.length ||
        (!applyToAll && hasSelectionChanged(applicableServiceIds, initialAddon?.linkedServiceIds ?? [])) ||
        active !== (initialAddon?.active ?? true)}
      onClose={onClose}
      onSubmit={handleSubmit}
      onDelete={initialAddon && onDelete ? () => onDelete(initialAddon) : undefined}
    >
      <div>
        <label htmlFor="addon-name" className={fieldLabelClass}>
          Add-on name <span className="text-burnt">*</span>
        </label>
        <input
          id="addon-name"
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. scalp massage, deep conditioning, beard oil"
          className={`${fieldClass} px-3`}
        />
      </div>

      <div>
        <label htmlFor="addon-description" className={fieldLabelClass}>
          Description
        </label>
        <textarea
          id="addon-description"
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Explain the add-on treatment or extra…"
          className={textareaClass}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="addon-duration" className={fieldLabelClass}>
            Extra duration (mins)
          </label>
          <input
            id="addon-duration"
            type="number"
            min="0"
            step="5"
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(Number(e.target.value))}
            className={`${fieldClass} px-3`}
          />
        </div>
        <div>
          <label htmlFor="addon-price" className={fieldLabelClass}>
            Extra price (₱ PHP) <span className="text-burnt">*</span>
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-glyph">
              +₱
            </span>
            <input
              id="addon-price"
              type="number"
              min="0"
              step="0.01"
              required
              value={pricePesos}
              onChange={(e) => setPricePesos(Number(e.target.value))}
              className={`${fieldClass} pl-8 pr-3`}
            />
          </div>
        </div>
      </div>

      {/* Applicable Services */}
      <div className="rounded-lg border border-hairline bg-mist p-4">
        <span className="text-sm font-semibold text-ink block mb-2">
          Service applicability
        </span>
        <div className="mb-2.5 flex flex-wrap items-center gap-4 text-sm">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name="applicability"
              checked={applyToAll}
              onChange={() => setApplyToAll(true)}
              className="accent-burnt focus-visible:ring-2 focus-visible:ring-focus"
            />
            <span className="text-ink font-medium">All services</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name="applicability"
              checked={!applyToAll}
              onChange={() => setApplyToAll(false)}
              className="accent-burnt focus-visible:ring-2 focus-visible:ring-focus"
            />
            <span className="text-ink font-medium">Specific services only</span>
          </label>
        </div>

        {!applyToAll && (
          <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1 pt-1 border-t border-hairline">
            {availableServices.map((srv) => (
              <Checkbox
                key={srv.id}
                checked={applicableServiceIds.includes(srv.id)}
                onChange={() => toggleService(srv.id)}
                className="w-full rounded-lg border border-hairline bg-white px-2.5 py-1.5 text-xs transition hover:bg-mist"
                label={<span className="truncate font-medium text-ink">{srv.name}</span>}
              />
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 rounded-lg border border-hairline bg-white p-4">
        <div>
          <span className="text-sm font-semibold text-ink block">
            Active on booking menu
          </span>
          <span className="text-xs text-muted block">
            Enable clients to select this add-on during booking.
          </span>
        </div>
        <Switch label="Active on booking menu" checked={active} onChange={() => setActive(!active)} />
      </div>
    </CatalogFormDialog>
  );
}
