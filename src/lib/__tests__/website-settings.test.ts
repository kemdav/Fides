import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  deriveBrandInitials,
  normalizeBrandInitials,
  resolveVisibilityTransition,
} from "../../components/merchant/website-settings/types.ts";
import { contactPageSchema, readContactPageContent } from "../validations/website-settings.ts";

describe("website visibility transition", () => {
  it("detects taking a live website offline", () => {
    assert.equal(resolveVisibilityTransition(true, false), "going-offline");
  });

  it("detects publishing an offline website online", () => {
    assert.equal(resolveVisibilityTransition(false, true), "going-online");
  });

  it("treats matching saved and draft visibility as unchanged", () => {
    assert.equal(resolveVisibilityTransition(true, true), "unchanged");
    assert.equal(resolveVisibilityTransition(false, false), "unchanged");
  });
});

describe("brand initials helpers", () => {
  it("derives initials from multi-word, single-word, and empty names", () => {
    assert.equal(deriveBrandInitials("Bella Vita Salon & Spa"), "BV");
    assert.equal(deriveBrandInitials("Fides"), "FI");
    assert.equal(deriveBrandInitials("   "), "BV");
  });

  it("trims, strips spaces, uppercases, and caps initials at 3 characters", () => {
    assert.equal(normalizeBrandInitials("  b v s  "), "BVS");
    assert.equal(normalizeBrandInitials("abcd"), "ABC");
    assert.equal(normalizeBrandInitials("  "), "");
  });
});

describe("Contact Us page content", () => {
  it("reads a saved hero headline, description, photo, and alt text", () => {
    assert.deepEqual(readContactPageContent({
      heroHeading: "Get in touch",
      heroDescription: "We are happy to help.",
      heroPhotoUrl: "https://cdn.example.com/contact.webp",
      heroPhotoAlt: "The studio reception",
      locationLatitude: 14.5547,
      locationLongitude: 121.0244,
    }), {
      heroHeading: "Get in touch",
      heroDescription: "We are happy to help.",
      heroPhotoUrl: "https://cdn.example.com/contact.webp",
      heroPhotoAlt: "The studio reception",
      locationLatitude: 14.5547,
      locationLongitude: 121.0244,
    });
  });

  it("ignores malformed saved hero content", () => {
    assert.deepEqual(readContactPageContent({ heroPhotoUrl: "javascript:alert(1)" }), {});
  });

  it("rejects a partially saved map location", () => {
    assert.deepEqual(readContactPageContent({ locationLatitude: 14.5547 }), {});
  });

  it("preserves grouped opening days and custom hours", () => {
    const openingHours = [
      { id: "weekdays", days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], opensAt: "09:00", closesAt: "18:00", isClosed: false },
      { id: "sunday", days: ["Sunday"], opensAt: "09:00", closesAt: "18:00", isClosed: false, customHours: "By appointment" },
    ];
    assert.deepEqual(readContactPageContent({ openingHours }).openingHours, openingHours);
  });

  it("converts older day-label schedules into the grouped weekday format", () => {
    assert.deepEqual(readContactPageContent({
      openingHours: [
        { id: "weekdays", dayLabel: "Monday – Friday", hours: "9:00 AM – 6:00 PM" },
        { id: "sunday", day: "Sunday", hours: "Closed" },
      ],
    }).openingHours, [
      { id: "weekdays", days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], opensAt: "09:00", closesAt: "18:00", isClosed: false },
      { id: "sunday", days: ["Sunday"], opensAt: "09:00", closesAt: "18:00", isClosed: true },
    ]);
  });

  it("rejects opening schedules that assign a weekday more than once", () => {
    assert.equal(contactPageSchema.safeParse({
      openingHours: [
        { id: "mon", days: ["Monday"], opensAt: "09:00", closesAt: "17:00", isClosed: false },
        { id: "also-mon", days: ["Monday"], opensAt: "10:00", closesAt: "18:00", isClosed: false },
      ],
    }).success, false);
  });
});
