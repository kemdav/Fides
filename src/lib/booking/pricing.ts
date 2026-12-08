import type {
  AppointmentLineItemDto,
  BookableAddonDto,
  BookablePackageBundledServiceDto,
  BookablePackageDto,
  BookingServiceDto,
} from "./dtos.ts";

export interface CatalogSelectionInput {
  serviceIds?: readonly string[];
  packageIds?: readonly string[];
  addonIds?: readonly string[];
}

export interface BookingCatalogSnapshot {
  services: readonly BookingServiceDto[];
  packages: readonly BookablePackageDto[];
  addons: readonly BookableAddonDto[];
}

export interface ResolvedCatalogPricing {
  selectedServices: BookingServiceDto[];
  selectedPackages: BookablePackageDto[];
  selectedAddons: BookableAddonDto[];
  effectiveServiceIds: string[];
  totalDurationMinutes: number;
  totalPriceCents: number;
  maxServiceBufferMinutes: number;
  lineItems: AppointmentLineItemDto[];
}

export type CatalogSelectionResolutionErrorCode =
  | "EMPTY_SELECTION"
  | "SERVICE_UNAVAILABLE"
  | "PACKAGE_UNAVAILABLE"
  | "ADDON_UNAVAILABLE"
  | "ADDON_INELIGIBLE";

export type CatalogSelectionResolution =
  | { ok: true; data: ResolvedCatalogPricing }
  | { ok: false; code: CatalogSelectionResolutionErrorCode; message: string };

export function dedupeIds(ids: readonly string[] | undefined): string[] {
  if (!ids || ids.length === 0) return [];
  return Array.from(new Set(ids.filter((id) => id.trim().length > 0)));
}

/**
 * Resolves package duration: explicit package duration when positive, otherwise
 * the sum of active bundled service durations weighted by item quantity.
 */
export function computePackageDurationMinutes(
  explicitDurationMinutes: number | null | undefined,
  bundledServices: readonly Pick<BookablePackageBundledServiceDto, "durationMinutes" | "quantity">[]
): number {
  const explicit = Math.max(0, Math.round(explicitDurationMinutes ?? 0));
  if (explicit > 0) return explicit;
  return bundledServices.reduce(
    (sum, item) => sum + Math.max(0, item.durationMinutes) * Math.max(1, item.quantity),
    0
  );
}

/**
 * Resolves the cleanup buffer required for a package as the maximum buffer of its bundled services.
 */
export function computePackageBufferMinutes(
  bundledServices: readonly Pick<BookablePackageBundledServiceDto, "bufferMinutes">[]
): number {
  return bundledServices.reduce(
    (max, item) => Math.max(max, Math.max(0, item.bufferMinutes)),
    0
  );
}

/**
 * Computes eligible staff IDs across a package's bundled services.
 * Returns `[]` only when no bundled service restricts staff; if bundled services
 * have disjoint non-empty staff assignments, callers should check each bundled
 * service individually via `bundledServices` so disjoint restrictions yield 0 staff.
 */
export function computePackageEligibleStaffIds(
  bundledServices: readonly Pick<BookablePackageBundledServiceDto, "eligibleStaffIds">[]
): string[] {
  const restrictedSets = bundledServices
    .map((item) => item.eligibleStaffIds)
    .filter((ids) => ids.length > 0);
  if (restrictedSets.length === 0) return [];
  const [first, ...rest] = restrictedSets;
  return first.filter((staffId) => rest.every((set) => set.includes(staffId)));
}

/**
 * Returns true if an add-on is globally eligible (no links in `service_addon_links`)
 * or linked to at least one of the selected / bundled services.
 */
export function isAddonEligibleForServices(
  addon: Pick<BookableAddonDto, "linkedServiceIds">,
  effectiveServiceIds: ReadonlySet<string> | readonly string[]
): boolean {
  if (addon.linkedServiceIds.length === 0) return true;
  const serviceSet =
    effectiveServiceIds instanceof Set
      ? effectiveServiceIds
      : new Set(effectiveServiceIds);
  return addon.linkedServiceIds.some((serviceId) => serviceSet.has(serviceId));
}

/**
 * Authoritatively validates selected services, packages, and add-ons against the
 * tenant's active catalog and computes total duration, total integer `price_cents`,
 * max service buffer, and normalized `appointment_services` line items without
 * double-counting bundled package services.
 */
export function resolveBookingCatalogSelection(
  catalog: BookingCatalogSnapshot,
  selection: CatalogSelectionInput,
  staffId: string | null = null
): CatalogSelectionResolution {
  const serviceIds = dedupeIds(selection.serviceIds);
  const packageIds = dedupeIds(selection.packageIds);
  const addonIds = dedupeIds(selection.addonIds);

  if (serviceIds.length === 0 && packageIds.length === 0) {
    return {
      ok: false,
      code: "EMPTY_SELECTION",
      message: "Select at least one active service or package.",
    };
  }

  const serviceById = new Map(catalog.services.map((service) => [service.id, service]));
  const selectedServices: BookingServiceDto[] = [];
  for (const id of serviceIds) {
    const service = serviceById.get(id);
    if (!service) {
      return {
        ok: false,
        code: "SERVICE_UNAVAILABLE",
        message: "One or more selected services are unavailable.",
      };
    }
    selectedServices.push(service);
  }

  const packageById = new Map(catalog.packages.map((pkg) => [pkg.id, pkg]));
  const selectedPackages: BookablePackageDto[] = [];
  for (const id of packageIds) {
    const pkg = packageById.get(id);
    if (!pkg || pkg.bundledServices.length === 0) {
      return {
        ok: false,
        code: "PACKAGE_UNAVAILABLE",
        message: "One or more selected packages are unavailable.",
      };
    }
    selectedPackages.push(pkg);
  }

  const effectiveServiceIdSet = new Set<string>();
  for (const service of selectedServices) {
    effectiveServiceIdSet.add(service.id);
  }
  for (const pkg of selectedPackages) {
    for (const bundledId of pkg.bundledServiceIds) {
      effectiveServiceIdSet.add(bundledId);
    }
  }

  const addonById = new Map(catalog.addons.map((addon) => [addon.id, addon]));
  const selectedAddons: BookableAddonDto[] = [];
  for (const id of addonIds) {
    const addon = addonById.get(id);
    if (!addon) {
      return {
        ok: false,
        code: "ADDON_UNAVAILABLE",
        message: "One or more selected add-ons are unavailable.",
      };
    }
    if (!isAddonEligibleForServices(addon, effectiveServiceIdSet)) {
      return {
        ok: false,
        code: "ADDON_INELIGIBLE",
        message: `Add-on "${addon.name}" is not eligible for the selected service or package.`,
      };
    }
    selectedAddons.push(addon);
  }

  const totalDurationMinutes =
    selectedServices.reduce((sum, item) => sum + Math.max(1, item.durationMinutes), 0) +
    selectedPackages.reduce((sum, item) => sum + Math.max(0, item.durationMinutes), 0) +
    selectedAddons.reduce((sum, item) => sum + Math.max(0, item.durationMinutes), 0);

  if (totalDurationMinutes <= 0) {
    return {
      ok: false,
      code: "SERVICE_UNAVAILABLE",
      message: "The selected items have no bookable duration.",
    };
  }

  const totalPriceCents =
    selectedServices.reduce((sum, item) => sum + Math.max(0, item.priceCents), 0) +
    selectedPackages.reduce((sum, item) => sum + Math.max(0, item.priceCents), 0) +
    selectedAddons.reduce((sum, item) => sum + Math.max(0, item.priceCents), 0);

  const maxServiceBufferMinutes = Math.max(
    selectedServices.reduce((max, item) => Math.max(max, Math.max(0, item.bufferMinutes)), 0),
    selectedPackages.reduce((max, pkg) => Math.max(max, Math.max(0, pkg.bufferMinutes)), 0)
  );

  // Emit one line per selected service, package, or add-on (never duplicate package sub-services).
  const lineItems: AppointmentLineItemDto[] = [
    ...selectedServices.map((service): AppointmentLineItemDto => ({
      lineType: "service",
      serviceId: service.id,
      packageId: null,
      addonId: null,
      itemName: service.name,
      priceCents: Math.max(0, service.priceCents),
      durationMinutes: Math.max(1, service.durationMinutes),
      staffId,
    })),
    ...selectedPackages.map((pkg): AppointmentLineItemDto => ({
      lineType: "package",
      serviceId: null,
      packageId: pkg.id,
      addonId: null,
      itemName: pkg.name,
      priceCents: Math.max(0, pkg.priceCents),
      durationMinutes: Math.max(0, pkg.durationMinutes),
      staffId,
    })),
    ...selectedAddons.map((addon): AppointmentLineItemDto => ({
      lineType: "addon",
      serviceId: null,
      packageId: null,
      addonId: addon.id,
      itemName: addon.name,
      priceCents: Math.max(0, addon.priceCents),
      durationMinutes: Math.max(0, addon.durationMinutes),
      staffId,
    })),
  ];

  return {
    ok: true,
    data: {
      selectedServices,
      selectedPackages,
      selectedAddons,
      effectiveServiceIds: Array.from(effectiveServiceIdSet),
      totalDurationMinutes,
      totalPriceCents,
      maxServiceBufferMinutes,
      lineItems,
    },
  };
}

export function buildAppointmentServiceInsertRows(params: {
  tenantId: string;
  appointmentId: string;
  lineItems: readonly AppointmentLineItemDto[];
  fallbackStaffId: string | null;
}): Array<{
  tenant_id: string;
  appointment_id: string;
  line_type: "service" | "package" | "addon";
  service_id: string | null;
  package_id: string | null;
  addon_id: string | null;
  item_name: string;
  staff_id: string | null;
  price_cents: number;
  duration_minutes: number;
}> {
  return params.lineItems.map((line) => ({
    tenant_id: params.tenantId,
    appointment_id: params.appointmentId,
    line_type: line.lineType,
    service_id: line.serviceId,
    package_id: line.packageId,
    addon_id: line.addonId,
    item_name: line.itemName,
    staff_id: line.staffId ?? params.fallbackStaffId,
    price_cents: line.priceCents,
    duration_minutes: line.durationMinutes,
  }));
}
