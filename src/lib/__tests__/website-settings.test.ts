import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  deriveBrandInitials,
  normalizeBrandInitials,
  resolveVisibilityTransition,
} from "../../components/merchant/website-settings/types.ts";
import { readContactPageContent } from "../validations/website-settings.ts";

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
});
