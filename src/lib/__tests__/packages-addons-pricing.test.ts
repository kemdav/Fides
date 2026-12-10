import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeAvailableSlots,
  evaluateAppointmentConflict,
  type AvailabilityContext,
} from "../booking/availability.ts";
import type {
  BookableAddonDto,
  BookablePackageDto,
  BookingServiceDto,
} from "../booking/dtos.ts";
import {
  buildAppointmentServiceInsertRows,
  computePackageBufferMinutes,
  computePackageDurationMinutes,
  isAddonEligibleForServices,
  resolveBookingCatalogSelection,
} from "../booking/pricing.ts";
import {
  createDashboardAppointmentInputSchema,
  createPublicBookingInputSchema,
  createWalkInAppointmentInputSchema,
  getAvailableSlotsInputSchema,
  parseBookingPackageQueryParam,
  previewAppointmentConflictInputSchema,
} from "../validations/booking.ts";

const TENANT_ID = "11111111-1111-4111-8111-111111111101";
const APPOINTMENT_ID = "99999999-9999-4999-8999-999999999901";

const SVC_HAIRCUT_ID = "22222222-2222-4222-8222-222222222201";
const SVC_FACIAL_ID = "22222222-2222-4222-8222-222222222202";
const SVC_MASSAGE_ID = "22222222-2222-4222-8222-222222222203";
const OTHER_TENANT_SVC_ID = "22222222-2222-4222-8222-222222222299";

const PKG_GLOW_ID = "44444444-4444-4444-8444-444444444401";
const PKG_EMPTY_ID = "44444444-4444-4444-8444-444444444402";
const OTHER_TENANT_PKG_ID = "44444444-4444-4444-8444-444444444499";

const ADDON_SCALP_ID = "55555555-5555-4555-8555-555555555501"; // linked to haircut
const ADDON_LED_MASK_ID = "55555555-5555-4555-8555-555555555502"; // linked to facial
const ADDON_AROMATHERAPY_ID = "55555555-5555-4555-8555-555555555503"; // global (no links)
const OTHER_TENANT_ADDON_ID = "55555555-5555-4555-8555-555555555599";

const STAFF_ANA_ID = "33333333-3333-4333-8333-333333333301";
const STAFF_BEN_ID = "33333333-3333-4333-8333-333333333302";

const SERVICES: BookingServiceDto[] = [
  {
    id: SVC_HAIRCUT_ID,
    name: "Signature haircut",
    category: "Style",
    description: null,
    durationMinutes: 45,
    bufferMinutes: 10,
    priceCents: 65000,
    eligibleStaffIds: [STAFF_ANA_ID, STAFF_BEN_ID],
  },
  {
    id: SVC_FACIAL_ID,
    name: "Hydra facial",
    category: "Skin",
    description: null,
    durationMinutes: 50,
    bufferMinutes: 15,
    priceCents: 120000,
    eligibleStaffIds: [STAFF_ANA_ID],
  },
  {
    id: SVC_MASSAGE_ID,
    name: "Deep tissue massage",
    category: "Body",
    description: null,
    durationMinutes: 60,
    bufferMinutes: 5,
    priceCents: 140000,
    eligibleStaffIds: [STAFF_BEN_ID],
  },
];

const PACKAGES: BookablePackageDto[] = [
  {
    id: PKG_GLOW_ID,
    name: "Glow Day Package",
    slug: "glow-day-package",
    description: "Haircut + Hydra facial bundle",
    priceCents: 160000, // discounted bundle vs 185000 sum
    durationMinutes: 95,
    bufferMinutes: 15,
    bundledServices: [
      {
        id: SVC_HAIRCUT_ID,
        name: "Signature haircut",
        durationMinutes: 45,
        bufferMinutes: 10,
        priceCents: 65000,
        quantity: 1,
        eligibleStaffIds: [STAFF_ANA_ID, STAFF_BEN_ID],
      },
      {
        id: SVC_FACIAL_ID,
        name: "Hydra facial",
        durationMinutes: 50,
        bufferMinutes: 15,
        priceCents: 120000,
        quantity: 1,
        eligibleStaffIds: [STAFF_ANA_ID],
      },
    ],
    bundledServiceIds: [SVC_HAIRCUT_ID, SVC_FACIAL_ID],
    eligibleStaffIds: [STAFF_ANA_ID],
  },
];

const ADDONS: BookableAddonDto[] = [
  {
    id: ADDON_SCALP_ID,
    name: "Scalp massage",
    description: null,
    durationMinutes: 15,
    priceCents: 30000,
    linkedServiceIds: [SVC_HAIRCUT_ID],
  },
  {
    id: ADDON_LED_MASK_ID,
    name: "LED light therapy",
    description: null,
    durationMinutes: 0, // zero-duration upgrade add-on
    priceCents: 40000,
    linkedServiceIds: [SVC_FACIAL_ID],
  },
  {
    id: ADDON_AROMATHERAPY_ID,
    name: "Aromatherapy mist",
    description: null,
    durationMinutes: 10,
    priceCents: 20000,
    linkedServiceIds: [], // globally eligible
  },
];

describe("Packages & add-ons authoritative pricing and line-item normalization", () => {
  it("aggregates package + service + add-on durations and integer price_cents without double-counting", () => {
    const resolved = resolveBookingCatalogSelection(
      { services: SERVICES, packages: PACKAGES, addons: ADDONS },
      {
        serviceIds: [SVC_MASSAGE_ID],
        packageIds: [PKG_GLOW_ID],
        addonIds: [ADDON_LED_MASK_ID, ADDON_AROMATHERAPY_ID],
      },
      STAFF_ANA_ID
    );

    assert.equal(resolved.ok, true);
    if (!resolved.ok) return;

    // Duration: massage (60) + Glow package (95) + LED (0) + Aromatherapy (10) = 165 min
    assert.equal(resolved.data.totalDurationMinutes, 165);
    // Price: massage (140000) + Glow package (160000) + LED (40000) + Aromatherapy (20000) = 360000
    assert.equal(resolved.data.totalPriceCents, 360000);
    // Buffer: max(massage 5, Glow package 15) = 15
    assert.equal(resolved.data.maxServiceBufferMinutes, 15);
    // Line items: 1 service + 1 package + 2 addons = 4 (bundled haircut/facial NOT emitted again)
    assert.equal(resolved.data.lineItems.length, 4);
    assert.deepEqual(
      resolved.data.lineItems.map((line) => ({
        lineType: line.lineType,
        itemName: line.itemName,
        priceCents: line.priceCents,
        durationMinutes: line.durationMinutes,
      })),
      [
        {
          lineType: "service",
          itemName: "Deep tissue massage",
          priceCents: 140000,
          durationMinutes: 60,
        },
        {
          lineType: "package",
          itemName: "Glow Day Package",
          priceCents: 160000,
          durationMinutes: 95,
        },
        {
          lineType: "addon",
          itemName: "LED light therapy",
          priceCents: 40000,
          durationMinutes: 0,
        },
        {
          lineType: "addon",
          itemName: "Aromatherapy mist",
          priceCents: 20000,
          durationMinutes: 10,
        },
      ]
    );

    const sumOfLines = resolved.data.lineItems.reduce((s, l) => s + l.priceCents, 0);
    assert.equal(sumOfLines, resolved.data.totalPriceCents);

    const dbRows = buildAppointmentServiceInsertRows({
      tenantId: TENANT_ID,
      appointmentId: APPOINTMENT_ID,
      lineItems: resolved.data.lineItems,
      fallbackStaffId: STAFF_ANA_ID,
    });
    assert.equal(dbRows.length, 4);
    assert.equal(dbRows[1]?.package_id, PKG_GLOW_ID);
    assert.equal(dbRows[1]?.service_id, null);
    assert.equal(dbRows[2]?.addon_id, ADDON_LED_MASK_ID);
    assert.equal(dbRows[2]?.duration_minutes, 0);
  });

  it("falls back to sum of bundled service durations when package duration_minutes is 0", () => {
    const glowPackage = PACKAGES[0];
    assert.ok(glowPackage);
    const duration = computePackageDurationMinutes(0, glowPackage.bundledServices);
    assert.equal(duration, 95);
    assert.equal(computePackageBufferMinutes(glowPackage.bundledServices), 15);
  });
});

describe("Add-on eligibility validation via service_addon_links", () => {
  it("allows add-ons linked to services inside a selected package and global add-ons", () => {
    const resolved = resolveBookingCatalogSelection(
      { services: SERVICES, packages: PACKAGES, addons: ADDONS },
      {
        packageIds: [PKG_GLOW_ID],
        addonIds: [ADDON_SCALP_ID, ADDON_LED_MASK_ID, ADDON_AROMATHERAPY_ID],
      }
    );
    assert.equal(resolved.ok, true);
    if (!resolved.ok) return;
    assert.equal(resolved.data.totalPriceCents, 160000 + 30000 + 40000 + 20000);
    assert.equal(resolved.data.totalDurationMinutes, 95 + 15 + 0 + 10);
  });

  it("rejects add-ons linked only to unselected services", () => {
    const ledMask = ADDONS[1];
    const aromatherapy = ADDONS[2];
    assert.ok(ledMask && aromatherapy);
    // Massage has neither haircut nor facial; LED mask requires facial
    assert.equal(isAddonEligibleForServices(ledMask, [SVC_MASSAGE_ID]), false);
    assert.equal(isAddonEligibleForServices(aromatherapy, [SVC_MASSAGE_ID]), true);

    const rejected = resolveBookingCatalogSelection(
      { services: SERVICES, packages: PACKAGES, addons: ADDONS },
      {
        serviceIds: [SVC_MASSAGE_ID],
        addonIds: [ADDON_LED_MASK_ID],
      }
    );
    assert.equal(rejected.ok, false);
    if (rejected.ok) return;
    assert.equal(rejected.code, "ADDON_INELIGIBLE");
  });

  it("rejects inactive, missing, or cross-tenant services, packages, and add-ons", () => {
    const crossTenantService = resolveBookingCatalogSelection(
      { services: SERVICES, packages: PACKAGES, addons: ADDONS },
      { serviceIds: [OTHER_TENANT_SVC_ID] }
    );
    assert.equal(crossTenantService.ok, false);
    if (!crossTenantService.ok) assert.equal(crossTenantService.code, "SERVICE_UNAVAILABLE");

    const crossTenantPkg = resolveBookingCatalogSelection(
      { services: SERVICES, packages: PACKAGES, addons: ADDONS },
      { packageIds: [OTHER_TENANT_PKG_ID] }
    );
    assert.equal(crossTenantPkg.ok, false);
    if (!crossTenantPkg.ok) assert.equal(crossTenantPkg.code, "PACKAGE_UNAVAILABLE");

    const glowPackage = PACKAGES[0];
    assert.ok(glowPackage);
    const emptyPkg: BookablePackageDto = {
      ...glowPackage,
      id: PKG_EMPTY_ID,
      bundledServices: [],
      bundledServiceIds: [],
    };
    const emptyPkgRes = resolveBookingCatalogSelection(
      { services: SERVICES, packages: [emptyPkg], addons: ADDONS },
      { packageIds: [PKG_EMPTY_ID] }
    );
    assert.equal(emptyPkgRes.ok, false);
    if (!emptyPkgRes.ok) assert.equal(emptyPkgRes.code, "PACKAGE_UNAVAILABLE");

    const crossTenantAddon = resolveBookingCatalogSelection(
      { services: SERVICES, packages: PACKAGES, addons: ADDONS },
      { serviceIds: [SVC_HAIRCUT_ID], addonIds: [OTHER_TENANT_ADDON_ID] }
    );
    assert.equal(crossTenantAddon.ok, false);
    if (!crossTenantAddon.ok) assert.equal(crossTenantAddon.code, "ADDON_UNAVAILABLE");
  });
});

describe("Availability engine with packages and add-ons", () => {
  const baseContext: AvailabilityContext = {
    timezone: "Asia/Manila",
    rules: {
      timezone: "Asia/Manila",
      bookingLeadTimeMinutes: 0,
      maxAdvanceDays: 14,
      slotIntervalMinutes: 30,
      defaultBufferMinutes: 0,
      staffAssignmentMode: "any_available",
      autoConfirm: false,
    },
    services: SERVICES,
    packages: PACKAGES,
    addons: ADDONS,
    staff: [
      { id: STAFF_ANA_ID, fullName: "Ana", title: "Senior Specialist", bio: null, imageUrl: null },
      { id: STAFF_BEN_ID, fullName: "Ben", title: "Stylist", bio: null, imageUrl: null },
    ],
    businessHours: [
      { dayOfWeek: 1, opensAt: "09:00:00", closesAt: "12:00:00", isClosed: false },
    ],
    weeklyOpeningHoursFallback: { monFri: "9:00 AM - 12:00 PM", sat: null, sun: null },
    businessClosures: [],
    shifts: [],
    leaves: [],
    busyIntervals: [],
  };

  it("computes slots and conflict checks using package + add-on duration and bundled staff skills", () => {
    const now = new Date("2026-11-30T08:00:00+08:00"); // Monday
    const result = computeAvailableSlots(
      baseContext,
      {
        packageIds: [PKG_GLOW_ID],
        addonIds: [ADDON_SCALP_ID],
        fromDate: "2026-11-30",
        toDate: "2026-11-30",
      },
      { now }
    );

    assert.ok(result);
    // Glow (95) + Scalp (15) = 110 min; buffer = 15 min; total price = 160000 + 30000 = 190000
    assert.equal(result.totalDurationMinutes, 110);
    assert.equal(result.bufferMinutes, 15);
    assert.equal(result.totalPriceCents, 190000);
    // 09:00-10:50 and 09:30-11:20 and 10:00-11:50 fit in 09:00-12:00; only Ana can perform Facial inside Glow package
    const mondaySlots = result.days[0]?.slots ?? [];
    assert.equal(mondaySlots.length, 3);
    assert.deepEqual(mondaySlots[0]?.availableStaffIds, [STAFF_ANA_ID]);

    // Ben cannot perform Glow package because Hydra facial is restricted to Ana
    const conflictBen = evaluateAppointmentConflict(
      baseContext,
      {
        packageIds: [PKG_GLOW_ID],
        staffId: STAFF_BEN_ID,
        startsAt: "2026-11-30T09:00:00+08:00",
      },
      { now }
    );
    assert.equal(conflictBen.hasConflict, true);
    assert.equal(conflictBen.reasonCode, "STAFF_UNAVAILABLE");
  });
});

describe("Zod validation & deduplication for serviceIds, packageIds, and addonIds", () => {
  it("deduplicates valid UUID arrays and rejects malformed UUIDs with fieldErrors", () => {
    const slotsOk = getAvailableSlotsInputSchema.safeParse({
      slug: "bella-vita",
      packageIds: [PKG_GLOW_ID, PKG_GLOW_ID],
      addonIds: [ADDON_SCALP_ID, ADDON_SCALP_ID, ADDON_AROMATHERAPY_ID],
      fromDate: "2026-12-01",
      toDate: "2026-12-07",
    });
    assert.equal(slotsOk.success, true);
    if (slotsOk.success) {
      assert.deepEqual(slotsOk.data.packageIds, [PKG_GLOW_ID]);
      assert.deepEqual(slotsOk.data.addonIds, [ADDON_SCALP_ID, ADDON_AROMATHERAPY_ID]);
    }

    const slotsBad = getAvailableSlotsInputSchema.safeParse({
      slug: "bella-vita",
      packageIds: ["not-a-uuid"],
      addonIds: ["also-bad"],
      fromDate: "2026-12-01",
      toDate: "2026-12-07",
    });
    assert.equal(slotsBad.success, false);
    if (!slotsBad.success) {
      const fields = slotsBad.error.flatten().fieldErrors;
      assert.ok(fields.packageIds && fields.packageIds.length > 0);
      assert.ok(fields.addonIds && fields.addonIds.length > 0);
    }

    const previewEmpty = previewAppointmentConflictInputSchema.safeParse({
      slug: "bella-vita",
      startsAt: "2026-12-01T10:00:00+08:00",
    });
    assert.equal(previewEmpty.success, false);

    const publicBookingOk = createPublicBookingInputSchema.safeParse({
      slug: "bella-vita",
      packageIds: [PKG_GLOW_ID, PKG_GLOW_ID],
      addonIds: [ADDON_LED_MASK_ID, ADDON_LED_MASK_ID],
      startsAt: "2026-12-01T10:00:00+08:00",
      customerName: "Bea Santos",
      customerEmail: "bea@example.com",
      customerPhone: "09171234567",
    });
    assert.equal(publicBookingOk.success, true);
    if (publicBookingOk.success) {
      assert.deepEqual(publicBookingOk.data.packageIds, [PKG_GLOW_ID]);
      assert.deepEqual(publicBookingOk.data.addonIds, [ADDON_LED_MASK_ID]);
    }

    const dashboardOk = createDashboardAppointmentInputSchema.safeParse({
      customerName: "Bea Santos",
      serviceId: SVC_HAIRCUT_ID,
      serviceIds: [SVC_HAIRCUT_ID, SVC_FACIAL_ID],
      packageIds: [PKG_GLOW_ID, PKG_GLOW_ID],
      addonIds: [ADDON_SCALP_ID, ADDON_SCALP_ID],
      date: "2026-12-01",
      time: "10:00 AM",
    });
    assert.equal(dashboardOk.success, true);
    if (dashboardOk.success) {
      assert.deepEqual(dashboardOk.data.serviceIds, [SVC_HAIRCUT_ID, SVC_FACIAL_ID]);
      assert.deepEqual(dashboardOk.data.packageIds, [PKG_GLOW_ID]);
      assert.deepEqual(dashboardOk.data.addonIds, [ADDON_SCALP_ID]);
    }

    const walkInBad = createWalkInAppointmentInputSchema.safeParse({
      customerName: "Bea Santos",
      customerPhone: "09171234567",
      staffId: "any",
      date: "2026-12-01",
      time: "10:00 AM",
    });
    assert.equal(walkInBad.success, false);

    assert.equal(parseBookingPackageQueryParam(PKG_GLOW_ID), PKG_GLOW_ID);
    assert.equal(parseBookingPackageQueryParam("invalid"), null);
  });
});
