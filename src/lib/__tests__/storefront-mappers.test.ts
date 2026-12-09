import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  mapCustomerBranches,
  mapCustomerCatalogServices,
  mapCustomerCategories,
  mapCustomerSpecialists,
} from "../storefront/customer-mappers.ts";
import type {
  StorefrontAddon,
  StorefrontBranch,
  StorefrontPackage,
  StorefrontService,
  StorefrontServiceCategory,
  StorefrontStaff,
} from "../storefront/queries.ts";

const sampleServices: StorefrontService[] = [
  {
    id: "svc-1",
    name: "Signature haircut",
    slug: "signature-haircut",
    description: "Tailored cut and blowout.",
    durationMinutes: 45,
    priceCents: 65000,
    imageUrl: "https://example.supabase.co/storage/v1/object/public/service-photos/cut.jpg",
    featured: true,
    categoryId: "cat-1",
    categoryName: "Style & Care",
    categorySlug: "style-and-care",
  },
  {
    id: "svc-2",
    name: "Wellness massage",
    slug: "wellness-massage",
    description: null,
    durationMinutes: 60,
    priceCents: 120000,
    imageUrl: null,
    featured: false,
    categoryId: null,
    categoryName: null,
    categorySlug: null,
  },
];

const samplePackages: StorefrontPackage[] = [
  {
    id: "pkg-1",
    name: "Renewal Package",
    slug: "renewal-package",
    description: "Massage and express facial.",
    durationMinutes: 90,
    priceCents: 235000,
    bundledServices: [],
    bundledServiceIds: [],
  },
];

const sampleAddOns: StorefrontAddon[] = [
  {
    id: "addon-1",
    name: "Aromatherapy Oil",
    description: "Warm aromatic oil.",
    durationMinutes: 15,
    priceCents: 25000,
    linkedServiceIds: [],
  },
  {
    id: "addon-2",
    name: "Hot Stone Enhancement",
    description: null,
    durationMinutes: 20,
    priceCents: 45000,
    linkedServiceIds: ["svc-2"],
  },
];

describe("mapCustomerCatalogServices", () => {
  it("maps services and packages, converts cents to PHP, and assigns compatible add-ons", () => {
    const mapped = mapCustomerCatalogServices(
      sampleServices,
      samplePackages,
      sampleAddOns,
      "bella-vita",
    );

    assert.equal(mapped.length, 3);
    assert.deepEqual(mapped[0], {
      id: "svc-1",
      name: "Signature haircut",
      category: "Style & Care",
      description: "Tailored cut and blowout.",
      duration: 45,
      price: 650,
      imageUrl: "https://example.supabase.co/storage/v1/object/public/service-photos/cut.jpg",
      addOns: [{ id: "addon-1", name: "Aromatherapy Oil", duration: 15, price: 250 }],
      kind: "service",
    });

    assert.deepEqual(mapped[1], {
      id: "svc-2",
      name: "Wellness massage",
      category: "General",
      description: "",
      duration: 60,
      price: 1200,
      imageUrl: "/images/storefront/Massage%20Service%20photograph.png",
      addOns: [
        { id: "addon-1", name: "Aromatherapy Oil", duration: 15, price: 250 },
        { id: "addon-2", name: "Hot Stone Enhancement", duration: 20, price: 450 },
      ],
      kind: "service",
    });

    assert.deepEqual(mapped[2], {
      id: "pkg-1",
      name: "Renewal Package",
      category: "Packages",
      description: "Massage and express facial.",
      duration: 90,
      price: 2350,
      imageUrl: null,
      addOns: [{ id: "addon-1", name: "Aromatherapy Oil", duration: 15, price: 250 }],
      kind: "package",
    });
  });

  it("returns null imageUrl when image_url is null for non-bella-vita tenants", () => {
    const mapped = mapCustomerCatalogServices(sampleServices, [], [], "other-studio");
    assert.equal(mapped[1]?.imageUrl, null);
  });
});

describe("mapCustomerCategories", () => {
  it("orders configured categories first and appends inferred categories without duplicates", () => {
    const categories: StorefrontServiceCategory[] = [
      { id: "cat-1", name: "Style & Care", slug: "style-and-care", sortOrder: 1 },
      { id: "cat-2", name: "Rest & Recover", slug: "rest-and-recover", sortOrder: 2 },
    ];
    const catalog = mapCustomerCatalogServices(sampleServices, samplePackages, [], "bella-vita");

    assert.deepEqual(mapCustomerCategories(categories, catalog), [
      "Style & Care",
      "Rest & Recover",
      "General",
      "Packages",
    ]);
  });
});

describe("mapCustomerSpecialists", () => {
  it("prepends Any available specialist before active staff", () => {
    const staff: StorefrontStaff[] = [
      { id: "staff-1", fullName: "Marco Reyes", title: "Senior Stylist", bio: null, imageUrl: null },
      { id: "staff-2", fullName: "Sofia Lim", title: "Therapist", bio: null, imageUrl: null },
    ];

    assert.deepEqual(mapCustomerSpecialists(staff), [
      { id: "any", name: "Any available specialist" },
      { id: "staff-1", name: "Marco Reyes" },
      { id: "staff-2", name: "Sofia Lim" },
    ]);
  });
});

describe("mapCustomerBranches", () => {
  it("returns branch names when present and falls back to tenant name otherwise", () => {
    const branches: StorefrontBranch[] = [
      { id: "br-1", name: "Cebu Main", isDefault: true },
      { id: "br-2", name: "BGC Studio", isDefault: false },
    ];
    assert.deepEqual(mapCustomerBranches(branches, { displayName: "Bella Vita", name: "Bella Vita" }), [
      "Cebu Main",
      "BGC Studio",
    ]);
    assert.deepEqual(mapCustomerBranches([], { displayName: "Bella Vita Studio", name: "Bella Vita" }), [
      "Bella Vita Studio",
    ]);
  });
});
