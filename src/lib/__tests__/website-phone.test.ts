import assert from "node:assert/strict";
import { test } from "node:test";
import { extractWebsitePhoneDigits, isWebsitePhone, normalizeWebsitePhone } from "../website-phone.ts";

test("website contact numbers store a fixed +63 prefix and digits", () => {
  for (const value of ["", "+639175550148", "+63281234567"]) {
    assert.equal(isWebsitePhone(value), true);
  }
  for (const value of ["+63", "09175550148", "+63 9175550148", "+63917abc0148", "+119175550148", "+63" + "9".repeat(11)]) {
    assert.equal(isWebsitePhone(value), false);
  }
});

test("legacy Philippine contact numbers can be edited in canonical form", () => {
  for (const value of ["+63 917 555 0148", "0917-555-0148", "639175550148", "9175550148"]) {
    assert.equal(normalizeWebsitePhone(value), "+639175550148");
  }
  assert.equal(normalizeWebsitePhone("+1 555 1234"), "+15551234");
  assert.equal(isWebsitePhone(normalizeWebsitePhone("+63 917 HELP")), false);
});

test("extractWebsitePhoneDigits strips +63, 63, or leading 0 for prefixed inputs", () => {
  assert.equal(extractWebsitePhoneDigits("+639171234567"), "9171234567");
  assert.equal(extractWebsitePhoneDigits("639171234567"), "9171234567");
  assert.equal(extractWebsitePhoneDigits("09171234567"), "9171234567");
  assert.equal(extractWebsitePhoneDigits("9171234567"), "9171234567");
  assert.equal(extractWebsitePhoneDigits("639"), "9");
});
