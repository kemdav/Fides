import assert from "node:assert/strict";
import { test } from "node:test";
import { saveServiceSchema } from "../../features/services/schema.ts";

const tenantId = "11111111-1111-4111-8111-111111111111";
const serviceId = "22222222-2222-4222-8222-222222222222";
const samplePhoto = new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], "service.jpg", { type: "image/jpeg" });

const baseInput = {
  tenantId,
  name: "Signature haircut",
  description: "Wash, cut, and blow-dry.",
  durationMinutes: 45,
  bufferMinutes: 0,
  priceCents: 85000,
  categoryId: null,
  active: true,
  featured: false,
  staffIds: [],
};

test("creating a service requires a photo", () => {
  const missing = saveServiceSchema.safeParse(baseInput);
  assert.equal(missing.success, false);
  if (!missing.success) {
    assert.equal(missing.error.issues[0]?.message, "Please upload a service photo.");
  }

  const withPhoto = saveServiceSchema.safeParse({ ...baseInput, photo: samplePhoto });
  assert.equal(withPhoto.success, true);
});

test("editing a service keeps existing photo optional and parses featured flag", () => {
  const parsed = saveServiceSchema.safeParse({
    ...baseInput,
    id: serviceId,
    featured: true,
  });
  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.equal(parsed.data.featured, true);
    assert.equal(parsed.data.photo, undefined);
  }
});
